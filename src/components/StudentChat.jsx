"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RiMessage2Line,
  RiAddLine,
  RiSendPlaneFill,
  RiChatOffLine,
  RiCloseLine,
  RiCustomerService2Line,
  RiUserStarLine,
  RiArrowGoBackLine,
  RiLoader4Line,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import {
  findSchoolContacts,
  getMessages,
  listConversations,
  openConversation,
  peerForConversation,
  sendMessage,
} from "../utils/chatApi";
import { formatTime } from "../utils/studentData";
import { PageHeader, EmptyState } from "./StudentUI";

const meFor = (student) => ({
  side: "student",
  key: `student:${student.id}`,
  name: student.name,
});

export default function StudentChat() {
  const { student } = useStudentScope();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [threadOpen, setThreadOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(null); // { loading, contacts }
  const scrollRef = useRef(null);
  const composerRef = useRef(null);

  const active = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) || null,
    [conversations, activeId]
  );
  const peer = active ? peerForConversation(active) : null;

  const loadConversations = useCallback(async () => {
    if (!student) return;
    try {
      const rows = await listConversations(student.id);
      setConversations(rows);
      setError("");
      return rows;
    } catch (err) {
      console.error(err);
      setError("Messages could not be loaded. Please try again.");
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!student) return;
    loadConversations();
  }, [loadConversations, student?.id]);

  // Keep the conversation list fresh while the page is open.
  useEffect(() => {
    if (!student) return undefined;
    const timer = setInterval(() => {
      loadConversations();
    }, 12000);
    return () => clearInterval(timer);
  }, [loadConversations, student?.id]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return undefined;
    }
    let alive = true;
    setLoadingMessages(true);

    const load = async () => {
      try {
        const rows = await getMessages(activeId);
        if (alive) setMessages(rows);
      } catch (err) {
        console.error(err);
        if (alive) setError("Could not load this conversation.");
      } finally {
        if (alive) setLoadingMessages(false);
      }
    };

    load();
    const timer = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [activeId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, activeId]);

  const openThread = (conversation) => {
    setActiveId(conversation.id);
    setThreadOpen(true);
    setError("");
  };

  const openPicker = async () => {
    if (!student) return;
    setPicker({ loading: true, contacts: [] });
    try {
      const contacts = await findSchoolContacts(student);
      setPicker({ loading: false, contacts });
    } catch (err) {
      console.error(err);
      setPicker(null);
      setError("Could not load school contacts.");
    }
  };

  const startChat = async (contact) => {
    if (!student) return;
    setPicker(null);
    setError("");
    try {
      const conversation = await openConversation(contact);
      setConversations((prev) => [
        conversation,
        ...prev.filter((item) => item.id !== conversation.id),
      ]);
      setActiveId(conversation.id);
      setThreadOpen(true);
    } catch (err) {
      console.error(err);
      setError("Could not start this conversation.");
    }
  };

  const onSend = async () => {
    if (!active || !student || sending) return;
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError("");
    try {
      await sendMessage({
        conversationId: active.id,
        me: meFor(student),
        body,
      });
      setText("");
      const rows = await getMessages(active.id);
      setMessages(rows);
      loadConversations();
      composerRef.current?.focus();
    } catch (err) {
      console.error(err);
      setError(err?.message || "Message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const onComposerKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSend();
    }
  };

  if (!student) return null;

  const me = meFor(student);

  return (
    <div className="sp-page">
      <PageHeader
        icon={RiMessage2Line}
        title="Messages"
        subtitle="Ask the school office or your class teacher a question."
        actions={
          <button type="button" className="sp-btn primary" onClick={openPicker}>
            <RiAddLine /> New chat
          </button>
        }
      />

      {error ? <div className="sp-note">{error}</div> : null}

      <div className={"sp-chat" + (threadOpen ? " thread-open" : "")}>
        <aside className="sp-chat-side">
          <div className="sp-chat-side-head">
            <b>Conversations</b>
            <button type="button" className="sp-btn soft sm" onClick={openPicker}>
              <RiAddLine /> New
            </button>
          </div>

          <div className="sp-chat-list">
            {loadingList ? (
              <div className="sp-loading" style={{ padding: "24px 10px" }}>
                <RiLoader4Line className="sp-spin" /> Loading…
              </div>
            ) : conversations.length === 0 ? (
              <div className="sp-chat-empty" style={{ padding: "28px 14px" }}>
                <RiChatOffLine />
                <p>No chats yet. Start one with the school office.</p>
                <button type="button" className="sp-btn soft sm" onClick={openPicker}>
                  <RiAddLine /> Message the school
                </button>
              </div>
            ) : (
              conversations.map((conversation) => {
                const item = peerForConversation(conversation);
                const isActive = conversation.id === activeId;
                return (
                  <button
                    key={conversation.id}
                    type="button"
                    className={"sp-chat-conv" + (isActive ? " active" : "")}
                    onClick={() => openThread(conversation)}
                  >
                    <span className="sp-chat-conv-title">{item.title}</span>
                    <span className="sp-chat-conv-sub">{item.subtitle}</span>
                    <span className="sp-chat-conv-badge">
                      {conversation.school_type === "teacher" ? "Class teacher" : "School office"}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="sp-chat-main">
          {!active ? (
            <div className="sp-chat-empty">
              <RiMessage2Line />
              <p>Select a conversation, or start a new chat with the school.</p>
              <button type="button" className="sp-btn soft" onClick={openPicker}>
                <RiAddLine /> New chat
              </button>
            </div>
          ) : (
            <>
              <div className="sp-chat-head">
                <button
                  type="button"
                  className="sp-chat-back"
                  onClick={() => setThreadOpen(false)}
                  aria-label="Back to conversations"
                >
                  <RiArrowGoBackLine />
                </button>
                <span className="sp-contact-ic">
                  <RiCustomerService2Line />
                </span>
                <div>
                  <div className="t-title">{peer?.title}</div>
                  <div className="t-sub">{peer?.subtitle}</div>
                </div>
              </div>

              <div className="sp-chat-scroll" ref={scrollRef}>
                {loadingMessages ? (
                  <div className="sp-loading" style={{ padding: 20 }}>
                    <RiLoader4Line className="sp-spin" /> Loading messages…
                  </div>
                ) : messages.length === 0 ? (
                  <div className="sp-chat-empty">
                    <RiChatOffLine />
                    <p>No messages yet. Say hello to start the conversation.</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const own = message.sender_key
                      ? message.sender_key === me.key
                      : message.sender_side === me.side;
                    return (
                      <div className={"sp-msg-row" + (own ? " own" : "")} key={message.id}>
                        <div className="sp-msg">
                          {!own && message.sender_name ? (
                            <div className="sp-msg-sender">{message.sender_name}</div>
                          ) : null}
                          {message.deleted ? (
                            <em>This message was deleted.</em>
                          ) : (
                            <span style={{ whiteSpace: "pre-wrap" }}>{message.body}</span>
                          )}
                          <div className="sp-msg-meta">
                            {own ? "You" : message.sender_name || "School"} ·{" "}
                            {formatTime(message.created_at)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="sp-chat-composer">
                <textarea
                  ref={composerRef}
                  rows={1}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={onComposerKeyDown}
                  placeholder="Write a message…"
                  aria-label="Message"
                />
                <button
                  type="button"
                  className="sp-btn primary"
                  onClick={onSend}
                  disabled={!text.trim() || sending}
                >
                  {sending ? <RiLoader4Line className="sp-spin" /> : <RiSendPlaneFill />}
                  {sending ? "Sending" : "Send"}
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {picker ? (
        <div className="sp-modal-overlay" onClick={() => setPicker(null)}>
          <div className="sp-modal" onClick={(event) => event.stopPropagation()}>
            <div className="sp-modal-head">
              <b>New chat</b>
              <button
                type="button"
                className="sp-icon-btn"
                style={{ borderColor: "var(--sp-line)", color: "var(--sp-link)", background: "var(--sp-surface-2)" }}
                onClick={() => setPicker(null)}
                aria-label="Close"
              >
                <RiCloseLine />
              </button>
            </div>
            <div className="sp-modal-body">
              {picker.loading ? (
                <div className="sp-loading">
                  <RiLoader4Line className="sp-spin" /> Loading contacts…
                </div>
              ) : picker.contacts.length === 0 ? (
                <EmptyState
                  icon={RiCustomerService2Line}
                  title="No contacts found"
                  text="Please contact the school office directly."
                />
              ) : (
                picker.contacts.map((contact) => (
                  <button
                    key={contact.key}
                    type="button"
                    className="sp-contact-btn"
                    onClick={() => startChat(contact)}
                  >
                    <span className="sp-contact-ic">
                      {contact.kind === "teacher" ? <RiUserStarLine /> : <RiCustomerService2Line />}
                    </span>
                    <span>
                      <b>{contact.title}</b>
                      <small>{contact.subtitle}</small>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
