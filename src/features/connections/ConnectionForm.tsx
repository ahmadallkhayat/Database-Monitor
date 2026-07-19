import { useState } from "react";
import {
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  PlugZap,
  X,
} from "lucide-react";
import type {
  ConnectionConfig,
  Engine,
  SshConfig,
} from "../../lib/types";
import { DEFAULT_PORT } from "../../lib/types";
import { testConnection } from "../../lib/ipc";
import { Button } from "../../components/ui/Button";
import {
  Field,
  Input,
  Segmented,
  Select,
} from "../../components/ui/controls";

const EMPTY_SSH: SshConfig = {
  host: "",
  port: 22,
  user: "",
  authMethod: "password",
  password: "",
  keyPath: "",
  keyPassphrase: "",
};

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="mb-2.5 mt-5 text-[11px] font-semibold uppercase tracking-wider text-ink-3 first:mt-0">
      {children}
    </h3>
  );
}

export function ConnectionForm({
  initial,
  isNew,
  onSave,
  onClose,
}: {
  initial: ConnectionConfig;
  isNew: boolean;
  onSave: (c: ConnectionConfig) => void;
  onClose: () => void;
}) {
  const [cfg, setCfg] = useState<ConnectionConfig>({
    ...initial,
    ssh: initial.ssh ?? { ...EMPTY_SSH },
  });
  const [test, setTest] = useState<{
    state: "idle" | "busy" | "ok" | "fail";
    message: string;
  }>({ state: "idle", message: "" });

  const set = (patch: Partial<ConnectionConfig>) =>
    setCfg((c) => ({ ...c, ...patch }));
  const setSsh = (patch: Partial<SshConfig>) =>
    setCfg((c) => ({ ...c, ssh: { ...(c.ssh ?? EMPTY_SSH), ...patch } }));

  const changeEngine = (engine: Engine) =>
    setCfg((c) => {
      const usingDefault =
        c.port === 0 || Object.values(DEFAULT_PORT).includes(c.port);
      return {
        ...c,
        engine,
        port: usingDefault ? DEFAULT_PORT[engine] : c.port,
      };
    });

  const isDemo = cfg.engine === "demo";
  const canSave =
    cfg.name.trim() !== "" && (isDemo || cfg.host.trim() !== "");

  async function runTest() {
    setTest({ state: "busy", message: "" });
    try {
      const version = await testConnection(cfg);
      setTest({ state: "ok", message: version });
    } catch (e) {
      setTest({ state: "fail", message: String(e) });
    }
  }

  const ssh = cfg.ssh ?? EMPTY_SSH;

  return (
    <aside className="flex w-100 shrink-0 flex-col border-l border-border bg-surface">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="text-[13px] font-semibold text-ink">
          {isNew ? "New connection" : "Edit connection"}
        </h2>
        <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={onClose} />
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <SectionTitle>General</SectionTitle>
        <div className="space-y-3">
          <Field label="Name">
            <Input
              value={cfg.name}
              onChange={(e) => set({ name: e.currentTarget.value })}
              placeholder="Production replica"
              autoFocus
            />
          </Field>
          <Field label="Engine">
            <Select
              value={cfg.engine}
              onChange={(e) => changeEngine(e.currentTarget.value as Engine)}
            >
              <option value="postgres">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="demo">Demo (synthetic data)</option>
            </Select>
          </Field>
        </div>

        {!isDemo && (
          <>
            <SectionTitle>Database</SectionTitle>
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_88px] gap-2">
                <Field label="Host">
                  <Input
                    value={cfg.host}
                    onChange={(e) => set({ host: e.currentTarget.value })}
                    placeholder="localhost"
                  />
                </Field>
                <Field label="Port">
                  <Input
                    inputMode="numeric"
                    value={cfg.port || ""}
                    onChange={(e) =>
                      set({ port: parseInt(e.currentTarget.value, 10) || 0 })
                    }
                  />
                </Field>
              </div>
              <Field label="Database">
                <Input
                  value={cfg.database}
                  onChange={(e) => set({ database: e.currentTarget.value })}
                  placeholder={cfg.engine === "postgres" ? "postgres" : "(all schemas)"}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="User">
                  <Input
                    value={cfg.user}
                    onChange={(e) => set({ user: e.currentTarget.value })}
                  />
                </Field>
                <Field label="Password">
                  <Input
                    type="password"
                    value={cfg.password}
                    onChange={(e) => set({ password: e.currentTarget.value })}
                  />
                </Field>
              </div>
            </div>

            <SectionTitle>Connection</SectionTitle>
            <Segmented
              value={cfg.useSsh ? "ssh" : "direct"}
              options={[
                { value: "direct", label: "Direct" },
                { value: "ssh", label: "SSH tunnel" },
              ]}
              onChange={(v) => set({ useSsh: v === "ssh" })}
            />

            {cfg.useSsh && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-[1fr_88px] gap-2">
                  <Field label="SSH host">
                    <Input
                      value={ssh.host}
                      onChange={(e) => setSsh({ host: e.currentTarget.value })}
                      placeholder="bastion.example.com"
                    />
                  </Field>
                  <Field label="Port">
                    <Input
                      inputMode="numeric"
                      value={ssh.port || ""}
                      onChange={(e) =>
                        setSsh({
                          port: parseInt(e.currentTarget.value, 10) || 0,
                        })
                      }
                    />
                  </Field>
                </div>
                <Field label="SSH user">
                  <Input
                    value={ssh.user}
                    onChange={(e) => setSsh({ user: e.currentTarget.value })}
                  />
                </Field>
                <Field label="Authentication">
                  <Segmented
                    value={ssh.authMethod}
                    options={[
                      { value: "password", label: "Password" },
                      { value: "key", label: "Private key" },
                    ]}
                    onChange={(v) => setSsh({ authMethod: v })}
                  />
                </Field>
                {ssh.authMethod === "password" ? (
                  <Field label="SSH password">
                    <Input
                      type="password"
                      value={ssh.password ?? ""}
                      onChange={(e) =>
                        setSsh({ password: e.currentTarget.value })
                      }
                    />
                  </Field>
                ) : (
                  <>
                    <Field label="Private key path">
                      <Input
                        value={ssh.keyPath ?? ""}
                        onChange={(e) =>
                          setSsh({ keyPath: e.currentTarget.value })
                        }
                        placeholder="C:\Users\you\.ssh\id_ed25519"
                      />
                    </Field>
                    <Field label="Key passphrase (optional)">
                      <Input
                        type="password"
                        value={ssh.keyPassphrase ?? ""}
                        onChange={(e) =>
                          setSsh({ keyPassphrase: e.currentTarget.value })
                        }
                      />
                    </Field>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <footer className="shrink-0 border-t border-border p-4">
        {test.state !== "idle" && (
          <div className="mb-3 flex items-start gap-1.5 text-xs">
            {test.state === "busy" && (
              <>
                <LoaderCircle size={14} className="mt-px animate-spin text-ink-3" />
                <span className="text-ink-3">Testing connection…</span>
              </>
            )}
            {test.state === "ok" && (
              <>
                <CircleCheck size={14} className="mt-px shrink-0 text-good" />
                <span className="break-all text-good">{test.message}</span>
              </>
            )}
            {test.state === "fail" && (
              <>
                <CircleAlert size={14} className="mt-px shrink-0 text-critical" />
                <span className="max-h-20 overflow-y-auto break-all text-critical">
                  {test.message}
                </span>
              </>
            )}
          </div>
        )}
        <div className="flex items-center gap-2">
          <Button
            icon={<PlugZap size={14} />}
            onClick={runTest}
            disabled={test.state === "busy" || (!isDemo && cfg.host.trim() === "")}
          >
            Test
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!canSave} onClick={() => onSave(cfg)}>
            Save
          </Button>
        </div>
      </footer>
    </aside>
  );
}
