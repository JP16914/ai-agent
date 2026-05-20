"use client";

import Image from "next/image";
import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

type ChatMessage = {
  id: string;
  role: "agent" | "system" | "user";
  text: string;
};

type UploadedProjectFile = {
  name: string;
  size: number;
  type: string;
  content: string;
  characterCount: number;
  lineCount: number;
  preview: string;
};

type ReleaseReadinessApiReport = {
  score: number | null;
  status: string;
  summary?: string;
  deductions: Array<{
    label: string;
    points: number;
    recommendation: string;
  }>;
};

type AgentChatApiReply = {
  reply: string;
  releaseReport?: ReleaseReadinessApiReport;
  persistence?: {
    status: "saved" | "skipped";
    reason?: string;
  };
};

const starterMessages: ChatMessage[] = [];

const authors = [
  {
    name: "thien nguyen",
    role: "Product and full-stack lead",
    image: "/author-thien.png"
  },
  {
    name: "phuoc nguyen",
    role: "Banana-cat release buddy",
    image: "/author-phuoc.jpg"
  }
];

const conversations = [
  {
    id: "release",
    label: "RR",
    title: "Release readiness command"
  },
  {
    id: "sprint",
    label: "SP",
    title: "Sprint risk planner"
  },
  {
    id: "code-risk",
    label: "CR",
    title: "Code-risk scan"
  },
  {
    id: "memory",
    label: "BM",
    title: "Bug memory lookup"
  },
  {
    id: "gitlab",
    label: "GA",
    title: "GitLab approval queue"
  }
];

export function DevFlowAgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages);
  const [input, setInput] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedProjectFile[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState("release");
  const streamRef = useRef<HTMLDivElement | null>(null);

  const loadedFileLabel =
    uploadedFiles.length === 1
      ? "1 file read"
      : `${uploadedFiles.length} files read`;

  const activeConversation = useMemo(
    () =>
      conversations.find((conversation) => conversation.id === activeConversationId) ??
      conversations[0],
    [activeConversationId]
  );
  const statusLabel = isThinking
    ? "Thinking"
    : uploadedFiles.length > 0
      ? "Context loaded"
      : "Ready";

  useEffect(() => {
    if (streamRef.current) {
      streamRef.current.scrollTop = streamRef.current.scrollHeight;
    }
  }, [messages.length, isThinking]);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const nextFiles = Array.from(event.target.files ?? []);

    if (nextFiles.length === 0) {
      setUploadedFiles([]);
      return;
    }

    setIsThinking(true);

    const readableFiles = await Promise.all(
      nextFiles.map(async (file) => {
        const text = await readFileAsText(file);

        return {
          name: file.name,
          size: file.size,
          type: file.type || "unknown",
          content: text,
          characterCount: text.length,
          lineCount: text.length === 0 ? 0 : text.split(/\r?\n/).length,
          preview: text.slice(0, 700)
        };
      })
    );

    setUploadedFiles(readableFiles);
    setMessages((current) => [
      ...current,
      {
        id: `system-file-${Date.now()}`,
        role: "system",
        text: `context: ${readableFiles.map((file) => file.name).join(", ")}`
      },
      {
        id: `agent-file-${Date.now()}`,
        role: "agent",
        text: `I read ${readableFiles.length} file${
          readableFiles.length === 1 ? "" : "s"
        }. Ask me what to check, and I will use only this provided context.`
      }
    ]);
    setIsThinking(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedInput = input.trim();

    if (!trimmedInput && uploadedFiles.length === 0) {
      return;
    }

    const userText =
      trimmedInput ||
      `Analyze uploaded file${
        uploadedFiles.length === 1 ? "" : "s"
      }: ${uploadedFiles.map((file) => file.name).join(", ")}`;

    setMessages((current) => [
      ...current,
      {
        id: `user-${Date.now()}`,
        role: "user",
        text: userText
      }
    ]);
    setInput("");
    setIsThinking(true);

    try {
      const response = await requestAgentReply({
        conversationId: activeConversationId,
        message: userText,
        uploadedFiles
      });

      setMessages((current) => [
        ...current,
        {
          id: `agent-${Date.now()}`,
          role: "agent",
          text: response.reply
        }
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: `agent-error-${Date.now()}`,
          role: "agent",
          text:
            "The backend could not complete that request. Check the server logs and MongoDB/GitLab configuration, then try again."
        }
      ]);
    } finally {
      setIsThinking(false);
    }
  }

  function handleNewRun() {
    setActiveConversationId("release");
    setMessages(starterMessages);
    setInput("");
    setUploadedFiles([]);
    setIsThinking(false);
  }

  return (
    <main className="voxelShell">
      <aside className="voxelSidebar" aria-label="Voxel AI navigation">
        <div className="voxelLogo" aria-label="Voxel AI DevFlow Agent">
          <FootprintMark size={22} />
          <div>
            <strong>Voxel AI</strong>
            <span>DevFlow Agent</span>
          </div>
        </div>

        <button className="newChatButton" onClick={handleNewRun} type="button">
          <PlusIcon />
          <span>New release check</span>
        </button>

        <section className="sidebarSection" aria-label="Conversations">
          <span className="sidebarEyebrow">Today</span>
          <div className="conversationList">
            {conversations.map((conversation) => {
              const active = conversation.id === activeConversationId;

              return (
                <button
                  aria-current={active ? "page" : undefined}
                  className="conversationButton"
                  key={conversation.id}
                  onClick={() => setActiveConversationId(conversation.id)}
                  type="button"
                >
                  <span>{conversation.label}</span>
                  <strong>{conversation.title}</strong>
                </button>
              );
            })}
          </div>
        </section>

        <section className="sidebarSection" aria-label="Project authors">
          <span className="sidebarEyebrow">Authors</span>
          <div className="authorStack">
            {authors.map((author) => (
              <article className="authorChip" key={author.name}>
                <Image
                  alt={author.name}
                  className="authorAvatar"
                  height={44}
                  src={author.image}
                  unoptimized
                  width={44}
                />
                <div>
                  <strong>{author.name}</strong>
                  <span>{author.role}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="sourceCard" id="files">
          <span className="sidebarEyebrow">Project source</span>
          <strong>
            {uploadedFiles.length > 0 ? "Files uploaded" : "Waiting for input"}
          </strong>
          <p>{loadedFileLabel}</p>
        </section>
      </aside>

      <section className="voxelMain" aria-label="DevFlow Agent chat">
        <header className="voxelHeader">
          <div>
            <h1>{activeConversation.title}</h1>
            <p>
              {messages.length} messages - deterministic scoring - {loadedFileLabel}
            </p>
          </div>
          <div className="headerActions">
            <span className="statusPill">{statusLabel}</span>
            <span className="statusPill isMuted">GitLab writes need approval</span>
          </div>
        </header>

        <div className="messagePane" ref={streamRef}>
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {isThinking ? <TypingBubble /> : null}
        </div>

        <form className="voxelComposer" onSubmit={handleSubmit}>
          <textarea
            aria-label="Message DevFlow Agent"
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask DevFlow about release readiness, test gaps, risky files, or bug-memory patterns..."
            rows={1}
            value={input}
          />

          {uploadedFiles.length > 0 ? (
            <div className="fileChips" aria-label="Uploaded files">
              {uploadedFiles.map((file) => (
                <span key={`${file.name}-${file.size}`}>
                  {file.name} - {file.lineCount} lines
                </span>
              ))}
            </div>
          ) : null}

          <div className="composerFooter">
            <div className="composerChips">
              <label className="toolChip" htmlFor="file-upload">
                <PlusIcon size={13} />
                <span>Attach project files</span>
              </label>
              <button className="toolChip isStrong" type="button">
                <SparkIcon />
                <span>Release readiness</span>
              </button>
              <button className="toolChip" type="button">
                GitLab approval
              </button>
              <button className="toolChip" type="button">
                MongoDB memory
              </button>
            </div>

            <button className="sendButton" type="submit" aria-label="Send">
              <SendIcon />
            </button>
          </div>

          <input
            id="file-upload"
            multiple
            onChange={handleFiles}
            type="file"
          />
        </form>

        <p className="composerNote">
          Voxel AI can make mistakes. DevFlow requires real context and approval
          before GitLab writes.
        </p>
      </section>
    </main>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === "system") {
    return <div className="systemDivider">- {message.text} -</div>;
  }

  const isUser = message.role === "user";

  return (
    <article className="chatBubbleRow" data-role={message.role}>
      {!isUser ? (
        <div className="agentAvatar" aria-hidden="true">
          <FootprintMark size={17} />
        </div>
      ) : null}

      <div className="chatBubble">
        <span>{isUser ? "You" : "DevFlow Agent"}</span>
        <p>{message.text}</p>
      </div>

      {isUser ? <div className="userAvatar">T</div> : null}
    </article>
  );
}

function TypingBubble() {
  return (
    <article className="chatBubbleRow" data-role="agent">
      <div className="agentAvatar" aria-hidden="true">
        <FootprintMark size={17} />
      </div>
      <div className="typingBubble" aria-label="DevFlow Agent is thinking">
        <i />
        <i />
        <i />
      </div>
    </article>
  );
}

function FootprintMark({
  size = 22,
  className = ""
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 40 40"
      width={size}
    >
      <g transform="matrix(1.07541,0,0,1.1001,-1.05651,-0.978215)">
        <path d="M13.319,4.13C13.319,4.13 10.313,4.08 9.501,9.535C9.133,13.546 12.568,15.516 14.12,15.497C15.556,15.495 17.638,14.151 17.486,9.765C17.334,5.38 14.98,4.15 13.319,4.13" />
      </g>
      <path d="M3.12,15.575C2.626,16.02 0.637,18.024 3.508,22.915C6.379,27.806 8.628,23.888 8.923,23.455C9.218,23.021 11.41,20.306 8.664,16.924C5.918,13.543 3.12,15.575 3.12,15.575Z" />
      <g transform="matrix(1.00722,0,0,0.981856,-0.205441,0.281328)">
        <path d="M24.03,4.13C22.048,4.309 20.472,5.325 20.922,9.814C21.373,14.304 24.4,15.613 25.402,15.499C26.404,15.385 28.84,12.521 28.427,9.814C28.013,7.107 26.837,4.296 24.03,4.13Z" />
      </g>
      <path d="M32.114,11.35C32.114,11.35 29.196,13.155 30.864,16.589C32.532,20.023 34.677,19.25 36,18.588C37.322,17.927 38.02,14.778 35.931,12.665C33.843,10.551 32.114,11.35 32.114,11.35Z" />
      <path d="M19.212,17.136C19.212,17.136 12.651,19.306 12.84,25.174C12.888,28.022 10.569,28.548 11.073,32.567C11.727,34.322 12.649,36.92 15.89,36.85C19.131,36.781 19.603,34.354 23.377,32.97C27.151,31.586 31.009,33.828 33.802,31.213C36.596,28.598 35.188,24.468 31.876,22.731C28.564,20.995 24.793,16.327 19.212,17.136Z" />
    </svg>
  );
}

function PlusIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.6"
      />
    </svg>
  );
}

function SparkIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path d="M12 2l1.5 5.5L19 9l-5.5 1.5L12 16l-1.5-5.5L5 9l5.5-1.5L12 2zM19 14l.8 3 3 .9-3 .9L19 22l-.8-3.2-3-.8 3-.9.8-3z" />
    </svg>
  );
}

function SendIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 19V5M5 12l7-7 7 7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.6"
      />
    </svg>
  );
}

async function requestAgentReply(input: {
  conversationId: string;
  message: string;
  uploadedFiles: UploadedProjectFile[];
}): Promise<AgentChatApiReply> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      conversationId: input.conversationId,
      message: input.message,
      files: input.uploadedFiles.map((file) => ({
        path: file.name,
        content: file.content,
        source: "upload"
      }))
    })
  });

  if (!response.ok) {
    throw new Error("Release readiness scoring failed.");
  }

  return response.json() as Promise<AgentChatApiReply>;
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    });
    reader.addEventListener("error", () => {
      reject(reader.error ?? new Error(`Unable to read ${file.name}`));
    });
    reader.readAsText(file);
  });
}
