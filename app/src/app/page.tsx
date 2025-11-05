"use client";

import { ReactNode, useMemo, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Mail,
  Play,
  Plus,
  RefreshCcw,
  Route,
  Sparkles,
  ToggleLeft,
  Webhook,
} from "lucide-react";

type StepType = "email" | "wait" | "slack" | "webhook" | "ai";

type EmailConfig = {
  to: string;
  subject: string;
  body: string;
};

type WaitConfig = {
  duration: number;
  unit: "minutes" | "hours" | "days";
};

type SlackConfig = {
  channel: string;
  message: string;
};

type WebhookConfig = {
  url: string;
  payload: string;
};

type AiConfig = {
  prompt: string;
  goal: string;
};

type AutomationStep =
  | { id: string; type: "email"; title: string; status: "ready" | "draft"; config: EmailConfig }
  | { id: string; type: "wait"; title: string; status: "ready" | "draft"; config: WaitConfig }
  | { id: string; type: "slack"; title: string; status: "ready" | "draft"; config: SlackConfig }
  | { id: string; type: "webhook"; title: string; status: "ready" | "draft"; config: WebhookConfig }
  | { id: string; type: "ai"; title: string; status: "ready" | "draft"; config: AiConfig };

type Trigger = {
  id: string;
  name: string;
  description: string;
};

const TRIGGERS: Trigger[] = [
  {
    id: "form_submission",
    name: "Form submission",
    description: "Runs whenever a lead completes the onboarding form.",
  },
  {
    id: "payment_received",
    name: "Payment received",
    description: "Triggered as soon as Stripe confirms a successful charge.",
  },
  {
    id: "inactivity",
    name: "No activity detected",
    description: "Checks if a customer has been inactive for 7 days.",
  },
];

const stepTypeMeta: Record<StepType, { label: string; description: string; icon: ReactNode }> = {
  email: {
    label: "Email",
    description: "Send a personalized email message to the contact.",
    icon: <Mail className="h-4 w-4" />,
  },
  wait: {
    label: "Delay",
    description: "Pause the workflow for a period of time before continuing.",
    icon: <Clock className="h-4 w-4" />,
  },
  slack: {
    label: "Slack",
    description: "Notify an internal Slack channel for human follow-up.",
    icon: <Bot className="h-4 w-4" />,
  },
  webhook: {
    label: "Webhook",
    description: "Call an external service with structured payload data.",
    icon: <Webhook className="h-4 w-4" />,
  },
  ai: {
    label: "AI assistant",
    description: "Generate a bespoke response using the onboarded AI agent.",
    icon: <Sparkles className="h-4 w-4" />,
  },
};

type SimulationEntry = {
  id: string;
  time: Date;
  message: string;
  stepId: string;
};

type AutomationState = {
  name: string;
  description: string;
  owner: string;
  segment: string;
  trigger: Trigger["id"];
  steps: AutomationStep[];
  active: boolean;
};

const defaultAutomation: AutomationState = {
  name: "High-intent onboarding",
  description:
    "Guide new signups from first touch to high-value activation with personalized follow-ups and AI driven nudges.",
  owner: "Growth Automation Team",
  segment: "Leads tagged Segment: high-intent",
  trigger: TRIGGERS[0].id,
  active: false,
  steps: [
    {
      id: crypto.randomUUID(),
      type: "email",
      title: "Send welcome email",
      status: "ready",
      config: {
        to: "{{lead.email}}",
        subject: "You're in! Let's get you activated",
        body:
          "Hi {{lead.firstName}},\n\nThanks for joining. Here's a quick 2-step plan to get value in under 5 minutes...",
      },
    },
    {
      id: crypto.randomUUID(),
      type: "wait",
      title: "Wait 1 day",
      status: "ready",
      config: {
        duration: 1,
        unit: "days",
      },
    },
    {
      id: crypto.randomUUID(),
      type: "ai",
      title: "Draft tailored activation plan",
      status: "draft",
      config: {
        goal: "Summarize key value props based on lead persona",
        prompt:
          "Using the CRM persona fields, craft a short 3 step activation plan that references their industry and tooling stack.",
      },
    },
    {
      id: crypto.randomUUID(),
      type: "slack",
      title: "Alert sales concierge",
      status: "draft",
      config: {
        channel: "#sales-high-intent",
        message:
          "Lead {{lead.company}} just completed activation plan. Drop a welcome Loom with relevant case studies.",
      },
    },
  ],
};

function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getStepIcon(step: AutomationStep) {
  return stepTypeMeta[step.type].icon;
}

function describeStep(step: AutomationStep) {
  switch (step.type) {
    case "email":
      return `${step.config.subject} → ${step.config.to}`;
    case "wait":
      return `Pause ${step.config.duration} ${step.config.unit}`;
    case "slack":
      return `Notify ${step.config.channel}`;
    case "webhook":
      return `POST ${step.config.url}`;
    case "ai":
      return `Goal: ${step.config.goal}`;
    default:
      return "";
  }
}

function estimateDurationMinutes(steps: AutomationStep[]) {
  return steps.reduce((total, step) => {
    if (step.type !== "wait") return total;
    const multiplier = step.config.unit === "minutes" ? 1 : step.config.unit === "hours" ? 60 : 60 * 24;
    return total + step.config.duration * multiplier;
  }, 0);
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

export default function Home() {
  const [automation, setAutomation] = useState<AutomationState>(defaultAutomation);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(automation.steps[0]?.id ?? null);
  const [simulation, setSimulation] = useState<SimulationEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const selectedStep = automation.steps.find((step) => step.id === selectedStepId) ?? null;

  const totalWaitMinutes = useMemo(() => estimateDurationMinutes(automation.steps), [automation.steps]);

  const triggerDetails = useMemo(
    () => TRIGGERS.find((trigger) => trigger.id === automation.trigger) ?? TRIGGERS[0],
    [automation.trigger],
  );

  const addStep = (type: StepType) => {
    const id = crypto.randomUUID();
    const newStep: AutomationStep =
      type === "email"
        ? {
            id,
            type,
            title: "New email",
            status: "draft",
            config: { to: "{{lead.email}}", subject: "", body: "" },
          }
        : type === "wait"
          ? { id, type, title: "New delay", status: "draft", config: { duration: 1, unit: "days" } }
          : type === "slack"
            ? { id, type, title: "New Slack notification", status: "draft", config: { channel: "#team", message: "" } }
            : type === "webhook"
              ? { id, type, title: "Webhook call", status: "draft", config: { url: "https://", payload: "{}" } }
              : {
                  id,
                  type,
                  title: "AI assist",
                  status: "draft",
                  config: { goal: "", prompt: "" },
                };

    setAutomation((current) => ({
      ...current,
      steps: [...current.steps, newStep],
    }));
    setSelectedStepId(id);
  };

  const commitStep = (nextStep: AutomationStep) => {
    setAutomation((current) => ({
      ...current,
      steps: current.steps.map((step) => (step.id === nextStep.id ? nextStep : step)),
    }));
  };

  const runSimulation = () => {
    setIsRunning(true);
    const now = new Date();
    let cursor = new Date(now);
    const log: SimulationEntry[] = automation.steps.map((step) => {
      if (step.type === "wait") {
        const minutes = estimateDurationMinutes([step]);
        cursor = addMinutes(cursor, minutes);
        return {
          id: step.id,
          stepId: step.id,
          time: new Date(cursor),
          message: `Waited ${step.config.duration} ${step.config.unit}`,
        };
      }

      const entry: SimulationEntry = {
        id: step.id,
        stepId: step.id,
        time: new Date(cursor),
        message: describeStep(step),
      };

      if (step.type === "ai") {
        entry.message = `AI generated plan: ${step.config.goal || "Provide personalized activation guidance"}`;
      }

      if (step.type === "webhook") {
        entry.message = `POST ${step.config.url} with payload ${step.config.payload}`;
      }

      cursor = addMinutes(cursor, 1);
      return entry;
    });

    setTimeout(() => {
      setSimulation(log);
      setIsRunning(false);
    }, 450);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-slate-50">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-12 lg:flex-row">
        <div className="w-full space-y-6 lg:w-2/3">
          <header className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/40 backdrop-blur">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-xs font-medium uppercase tracking-wide text-white/80">
                  <Route className="h-3 w-3" /> Flow automation
                </div>
                <input
                  value={automation.name}
                  onChange={(event) =>
                    setAutomation((prev) => ({
                      ...prev,
                      name: event.target.value,
                    }))
                  }
                  className="w-full bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:text-white/60"
                  placeholder="Workflow name"
                />
                <textarea
                  value={automation.description}
                  onChange={(event) =>
                    setAutomation((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  className="w-full resize-none bg-transparent text-sm leading-relaxed text-white/70 outline-none"
                  placeholder="Describe the automation's intent"
                  rows={2}
                />
              </div>
              <div className="flex flex-col items-start gap-3 md:items-end">
                <span className="text-xs uppercase tracking-[0.2em] text-white/50">Status</span>
                <button
                  type="button"
                  onClick={() =>
                    setAutomation((prev) => ({
                      ...prev,
                      active: !prev.active,
                    }))
                  }
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${automation.active ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40" : "bg-white/10 text-white/60 ring-1 ring-white/20"}`}
                >
                  <ToggleLeft className={`h-4 w-4 ${automation.active ? "rotate-180 text-emerald-300" : "text-white/60"}`} />
                  {automation.active ? "Active" : "Draft"}
                </button>
                <div className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
                  Owner · {automation.owner}
                </div>
              </div>
            </div>
          </header>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/40 backdrop-blur">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Trigger</h2>
                <p className="text-sm text-white/60">Choose how contacts enter this automation.</p>
              </div>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {TRIGGERS.map((trigger) => {
                const isActive = trigger.id === automation.trigger;
                return (
                  <button
                    type="button"
                    key={trigger.id}
                    onClick={() =>
                      setAutomation((prev) => ({
                        ...prev,
                        trigger: trigger.id,
                      }))
                    }
                    className={`flex h-full flex-col justify-between rounded-2xl border p-4 text-left transition ${isActive ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-50" : "border-white/10 bg-white/5 text-white/80 hover:border-white/30"}`}
                  >
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold uppercase tracking-wider">{trigger.name}</h3>
                      <p className="text-xs leading-relaxed text-white/60">{trigger.description}</p>
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs text-white/50">
                      <ChevronRight className="h-3 w-3" />
                      {isActive ? "In use" : "Select"}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/40 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Journey designer</h2>
                <p className="text-sm text-white/60">Steps execute in order. Add AI automation, notifications, waits, and more.</p>
              </div>
              <div className="flex gap-2">
                {(Object.keys(stepTypeMeta) as StepType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => addStep(type)}
                    className="flex items-center gap-1 rounded-full border border-dashed border-white/30 px-3 py-1.5 text-xs font-medium text-white/70 transition hover:border-white/60 hover:text-white"
                  >
                    <Plus className="h-3 w-3" />
                    {stepTypeMeta[type].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {automation.steps.map((step, index) => {
                const isSelected = step.id === selectedStepId;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setSelectedStepId(step.id)}
                    className={`group flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition ${isSelected ? "border-emerald-400/60 bg-emerald-500/15" : "border-white/10 bg-white/5 hover:border-white/30"}`}
                  >
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${isSelected ? "border-emerald-300 bg-emerald-500/20" : "border-white/10 bg-white/5"}`}>
                      {getStepIcon(step)}
                    </div>
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-white/90">
                          {index + 1}. {step.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${step.status === "ready" ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"}`}
                        >
                          {step.status}
                        </span>
                      </div>
                      <span className="text-xs text-white/60">{describeStep(step)}</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-white/30" />
                  </button>
                );
              })}
            </div>

            {selectedStep && (
              <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5">
                <header className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-white/90">Configure · {stepTypeMeta[selectedStep.type].label}</h3>
                    <p className="text-xs text-white/50">{stepTypeMeta[selectedStep.type].description}</p>
                  </div>
                  <div className="flex gap-2 text-xs text-white/60">
                    <span>Step status</span>
                    <button
                      type="button"
                      onClick={() =>
                        commitStep({
                          ...selectedStep,
                          status: selectedStep.status === "ready" ? "draft" : "ready",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-1 transition hover:border-white/40 hover:text-white"
                    >
                      <RefreshCcw className="h-3 w-3" />
                      Toggle
                    </button>
                  </div>
                </header>

                <div className="mt-4 space-y-4">
                  <label className="flex flex-col gap-1 text-sm text-white/70">
                    Step title
                    <input
                      value={selectedStep.title}
                      onChange={(event) =>
                        commitStep({
                          ...selectedStep,
                          title: event.target.value,
                        })
                      }
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                    />
                  </label>

                  {selectedStep.type === "email" && (
                    <div className="space-y-3">
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Recipient
                        <input
                          value={selectedStep.config.to}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, to: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Subject
                        <input
                          value={selectedStep.config.subject}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, subject: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Body
                        <textarea
                          value={selectedStep.config.body}
                          rows={6}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, body: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                    </div>
                  )}

                  {selectedStep.type === "wait" && (
                    <div className="flex gap-3">
                      <label className="flex w-24 flex-col gap-1 text-sm text-white/70">
                        Duration
                        <input
                          type="number"
                          min={1}
                          value={selectedStep.config.duration}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: {
                                ...selectedStep.config,
                                duration: Number(event.target.value) > 0 ? Number(event.target.value) : 1,
                              },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-1 flex-col gap-1 text-sm text-white/70">
                        Unit
                        <select
                          value={selectedStep.config.unit}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, unit: event.target.value as WaitConfig["unit"] },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        >
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {selectedStep.type === "slack" && (
                    <div className="space-y-3">
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Channel
                        <input
                          value={selectedStep.config.channel}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, channel: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Message
                        <textarea
                          value={selectedStep.config.message}
                          rows={4}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, message: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                    </div>
                  )}

                  {selectedStep.type === "webhook" && (
                    <div className="space-y-3">
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        URL
                        <input
                          value={selectedStep.config.url}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, url: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Payload
                        <textarea
                          value={selectedStep.config.payload}
                          rows={4}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, payload: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                    </div>
                  )}

                  {selectedStep.type === "ai" && (
                    <div className="space-y-3">
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Goal
                        <input
                          value={selectedStep.config.goal}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, goal: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-white/70">
                        Prompt
                        <textarea
                          value={selectedStep.config.prompt}
                          rows={5}
                          onChange={(event) =>
                            commitStep({
                              ...selectedStep,
                              config: { ...selectedStep.config, prompt: event.target.value },
                            })
                          }
                          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="w-full space-y-6 lg:w-1/3">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/40 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Automation insights</h2>
              <Sparkles className="h-4 w-4 text-emerald-300" />
            </div>
            <div className="mt-6 space-y-4 text-sm text-white/70">
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-white/50">Total span</p>
                  <p className="text-base font-semibold text-white">{Math.max(1, totalWaitMinutes)} minutes</p>
                </div>
                <Clock className="h-5 w-5 text-white/50" />
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-white/50">Steps</p>
                  <p className="text-base font-semibold text-white">{automation.steps.length} total</p>
                </div>
                <Route className="h-5 w-5 text-white/50" />
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-white/50">Segment</p>
                <input
                  value={automation.segment}
                  onChange={(event) =>
                    setAutomation((prev) => ({
                      ...prev,
                      segment: event.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-white/50">Trigger summary</p>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{triggerDetails.description}</p>
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/40 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Test run</h2>
              <button
                type="button"
                onClick={runSimulation}
                disabled={isRunning}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-500/90 px-3 py-1.5 text-sm font-medium text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play className="h-4 w-4" />
                {isRunning ? "Running" : "Run simulation"}
              </button>
            </div>
            <div className="space-y-3">
              {simulation.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/20 bg-slate-950/50 p-4 text-sm text-white/60">
                  Launch a simulation to preview message payloads, AI generations, and workflow timing.
                </div>
              )}
              {simulation.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-slate-950/40 p-3"
                >
                  <CheckCircle2 className="mt-1 h-4 w-4 text-emerald-300" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs text-white/50">
                      <span>{formatTime(entry.time)}</span>
                      <span>Step {automation.steps.findIndex((step) => step.id === entry.stepId) + 1}</span>
                    </div>
                    <p className="mt-1 text-sm text-white/80">{entry.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-gradient-to-b from-emerald-500/10 to-emerald-500/20 p-6 shadow-xl shadow-black/30 backdrop-blur">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-emerald-100">Activation checklist</h2>
                <p className="mt-2 text-sm text-emerald-50/70">
                  Before deploying, ensure each step has fresh copy, dynamic variables are tested, and webhook payloads match the expected schema.
                </p>
              </div>
              <Sparkles className="h-5 w-5 text-emerald-200" />
            </div>
            <ul className="mt-4 space-y-2 text-sm text-emerald-50/80">
              <li>- Validate merge tags like {"{{lead.firstName}}"} in all outbound messages.</li>
              <li>- Confirm Slack channel permissions for concierge notifications.</li>
              <li>- Sync AI prompt with latest ICP personas documented in Notion.</li>
              <li>- Dry-run webhook in staging to inspect response latency.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
