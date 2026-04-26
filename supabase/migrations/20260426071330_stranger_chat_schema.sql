/*
  # Stranger Chat Schema

  ## Overview
  Schema for an Omegle-style stranger chat application supporting text, video, and combined modes.

  ## Tables

  ### waiting_queue
  Holds users waiting to be matched with a stranger.
  - `user_id` (uuid, pk) - auth user ID
  - `chat_type` (text) - 'text', 'video', or 'both'
  - `created_at` (timestamptz) - when they joined the queue

  ### chat_sessions
  Active and completed chat sessions between two users.
  - `id` (uuid, pk)
  - `user1_id` (uuid) - the user who was waiting (matched)
  - `user2_id` (uuid) - the user who found the match (initiator)
  - `chat_type` (text) - negotiated chat type
  - `created_at` (timestamptz)
  - `ended_at` (timestamptz, nullable) - when session ended

  ## Functions

  ### find_or_queue(p_user_id, p_chat_type)
  Atomically finds a compatible waiting user or adds current user to queue.
  Returns JSON with session_id (null if queued) and partner_id/is_initiator if matched.

  ## Security
  - RLS enabled on all tables
  - Users can only insert their own queue entry
  - Users can only view sessions they participate in
  - find_or_queue is SECURITY DEFINER to atomically handle matching
*/

-- Waiting queue table
CREATE TABLE IF NOT EXISTS waiting_queue (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  chat_type text NOT NULL CHECK (chat_type IN ('text', 'video', 'both')),
  created_at timestamptz DEFAULT now()
);

-- Chat sessions table
CREATE TABLE IF NOT EXISTS chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user1_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user2_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chat_type text NOT NULL CHECK (chat_type IN ('text', 'video', 'both')),
  created_at timestamptz DEFAULT now(),
  ended_at timestamptz
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_waiting_queue_chat_type ON waiting_queue(chat_type, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user1 ON chat_sessions(user1_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user2 ON chat_sessions(user2_id);

-- Enable RLS
ALTER TABLE waiting_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;

-- RLS: waiting_queue
CREATE POLICY "Users can insert own queue entry"
  ON waiting_queue FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own queue entry"
  ON waiting_queue FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own queue entry"
  ON waiting_queue FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS: chat_sessions
CREATE POLICY "Users can view own sessions"
  ON chat_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can update own sessions"
  ON chat_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user1_id OR auth.uid() = user2_id)
  WITH CHECK (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Enable Realtime for chat_sessions (so waiting users get notified when matched)
ALTER TABLE chat_sessions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'chat_sessions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_sessions;
  END IF;
END $$;

-- Atomic find-or-queue function
CREATE OR REPLACE FUNCTION find_or_queue(p_user_id uuid, p_chat_type text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_other_user_id uuid;
  v_session_id uuid;
BEGIN
  -- Clean up any stale entry for this user
  DELETE FROM waiting_queue WHERE user_id = p_user_id;

  -- Find a compatible waiting user (not self), lock atomically
  SELECT user_id INTO v_other_user_id
  FROM waiting_queue
  WHERE user_id != p_user_id
    AND (
      chat_type = p_chat_type
      OR chat_type = 'both'
      OR p_chat_type = 'both'
    )
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  -- No match found: add self to queue
  IF v_other_user_id IS NULL THEN
    INSERT INTO waiting_queue (user_id, chat_type, created_at)
    VALUES (p_user_id, p_chat_type, now());
    RETURN json_build_object('session_id', null);
  END IF;

  -- Match found: remove other user from queue
  DELETE FROM waiting_queue WHERE user_id = v_other_user_id;

  -- Create session (other user is user1/non-initiator, caller is user2/initiator)
  INSERT INTO chat_sessions (user1_id, user2_id, chat_type)
  VALUES (v_other_user_id, p_user_id, p_chat_type)
  RETURNING id INTO v_session_id;

  RETURN json_build_object(
    'session_id', v_session_id,
    'partner_id', v_other_user_id,
    'is_initiator', true
  );
END;
$$;

-- Cleanup stale queue entries older than 2 minutes
CREATE OR REPLACE FUNCTION cleanup_stale_queue()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM waiting_queue WHERE created_at < now() - interval '2 minutes';
END;
$$;
