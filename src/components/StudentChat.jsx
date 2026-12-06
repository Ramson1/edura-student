"use client";

import { useState, useEffect } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentChat() {
  const { supabase, student } = useSupabase();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  useEffect(() => {
    if (!supabase) return;

    const channel = supabase
      .channel("student_chat")
      .on(
        "postgres_changes",
        { event: "INSERT", channel: "student_chat" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const sendMessage = async () => {
    if (!input.trim() || !supabase) return;
    await supabase.from("student_chat").insert([{ message: input, student_id: student?.id, created_at: new Date() }]);
    setInput("");
  };

  return (
    <div className="chat-container">
      <div className="chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className="message">
            <p>{msg.message}</p>
            <small>{msg.student_id}</small>
          </div>
        ))}
      </div>
      <div className="chat-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button onClick={sendMessage}>Send</button>
      </div>
    </div>
  );
}