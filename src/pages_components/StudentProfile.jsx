"use client";

import { useState } from "react";
import { useSupabase } from "../utils/supabaseClient";

export default function StudentProfile() {
  const { supabase, student } = useSupabase();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;

    supabase
      .from("student_profiles")
      .select("*")
      .eq("student_id", student?.id)
      .single()
      .then(({ data }) => {
        setProfile(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [supabase]);

  if (loading) return <p>Loading profile...</p>;

  if (!profile) return <p>No profile found.</p>;

  return (
    <div className="profile-container">
      <h2>Profile</h2>
      <p>Name: {profile.name}</p>
      <p>Class: {profile.class}</p>
      <p>Email: {profile.email}</p>
      <p>Parent Contact: {profile.parent_contact}</p>
    </div>
  );
}