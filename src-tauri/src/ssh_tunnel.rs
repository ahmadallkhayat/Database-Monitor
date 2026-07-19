//! Local port-forward over SSH (libssh2). The DB driver connects to
//! 127.0.0.1:<local_port> and bytes are bridged through a direct-tcpip
//! channel to the database host as seen from the SSH server.
//! NOTE: the server host key is not checked against known_hosts yet.

use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use ssh2::Session;

use crate::types::SshConfig;

pub struct SshTunnel {
    pub local_port: u16,
    stop: Arc<AtomicBool>,
}

impl SshTunnel {
    pub fn open(cfg: &SshConfig, remote_host: &str, remote_port: u16) -> Result<Self, String> {
        let addr = format!("{}:{}", cfg.host, cfg.port);
        let tcp = TcpStream::connect(&addr)
            .map_err(|e| format!("SSH: cannot reach {addr}: {e}"))?;
        tcp.set_nodelay(true).ok();

        let mut sess = Session::new().map_err(|e| format!("SSH session: {e}"))?;
        sess.set_tcp_stream(tcp);
        sess.handshake().map_err(|e| format!("SSH handshake: {e}"))?;

        if cfg.auth_method == "key" {
            let key = cfg.key_path.clone().unwrap_or_default();
            if key.is_empty() {
                return Err("SSH: private key path is empty".into());
            }
            let passphrase = cfg
                .key_passphrase
                .as_deref()
                .filter(|s| !s.is_empty());
            sess.userauth_pubkey_file(&cfg.user, None, Path::new(&key), passphrase)
                .map_err(|e| format!("SSH key authentication failed: {e}"))?;
        } else {
            sess.userauth_password(&cfg.user, cfg.password.as_deref().unwrap_or(""))
                .map_err(|e| format!("SSH password authentication failed: {e}"))?;
        }
        if !sess.authenticated() {
            return Err("SSH authentication failed".into());
        }
        sess.set_keepalive(true, 30);

        let listener = TcpListener::bind("127.0.0.1:0")
            .map_err(|e| format!("tunnel listener: {e}"))?;
        let local_port = listener.local_addr().map_err(|e| e.to_string())?.port();
        listener
            .set_nonblocking(true)
            .map_err(|e| e.to_string())?;

        let stop = Arc::new(AtomicBool::new(false));
        let stop_t = stop.clone();
        let remote_host = remote_host.to_string();

        // Serial accept loop — the monitor holds a single DB connection.
        thread::spawn(move || loop {
            if stop_t.load(Ordering::Relaxed) {
                break;
            }
            match listener.accept() {
                Ok((local, _)) => bridge(&sess, local, &remote_host, remote_port, &stop_t),
                Err(ref e) if e.kind() == ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(50));
                }
                Err(_) => break,
            }
        });

        Ok(SshTunnel { local_port, stop })
    }
}

impl Drop for SshTunnel {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

fn bridge(
    sess: &Session,
    mut local: TcpStream,
    remote_host: &str,
    remote_port: u16,
    stop: &AtomicBool,
) {
    sess.set_blocking(true);
    let mut chan = match sess.channel_direct_tcpip(remote_host, remote_port, None) {
        Ok(c) => c,
        Err(_) => return,
    };
    local.set_nodelay(true).ok();
    if local.set_nonblocking(true).is_err() {
        return;
    }
    sess.set_blocking(false);

    let mut buf = [0u8; 16384];
    loop {
        if stop.load(Ordering::Relaxed) {
            break;
        }
        let mut moved = false;

        match local.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                if write_channel(&mut chan, &buf[..n], stop).is_err() {
                    break;
                }
                moved = true;
            }
            Err(ref e) if e.kind() == ErrorKind::WouldBlock => {}
            Err(_) => break,
        }

        match chan.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                if write_local(&mut local, &buf[..n]).is_err() {
                    break;
                }
                moved = true;
            }
            Err(ref e) if e.kind() == ErrorKind::WouldBlock => {}
            Err(_) => break,
        }

        if chan.eof() {
            break;
        }
        if !moved {
            thread::sleep(Duration::from_millis(5));
        }
    }

    sess.set_blocking(true);
    let _ = chan.close();
}

fn write_channel(chan: &mut ssh2::Channel, mut data: &[u8], stop: &AtomicBool) -> Result<(), ()> {
    while !data.is_empty() {
        if stop.load(Ordering::Relaxed) {
            return Err(());
        }
        match chan.write(data) {
            Ok(0) => return Err(()),
            Ok(n) => data = &data[n..],
            Err(ref e) if e.kind() == ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(2));
            }
            Err(_) => return Err(()),
        }
    }
    Ok(())
}

fn write_local(local: &mut TcpStream, mut data: &[u8]) -> Result<(), ()> {
    while !data.is_empty() {
        match local.write(data) {
            Ok(0) => return Err(()),
            Ok(n) => data = &data[n..],
            Err(ref e) if e.kind() == ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(2));
            }
            Err(_) => return Err(()),
        }
    }
    Ok(())
}
