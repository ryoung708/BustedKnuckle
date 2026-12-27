import {legacyAuthCallbackKind,bindLegacyAccountCallback} from "./workspace-auth.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.81.1";

export const SUPABASE_URL = "https://wpxvaqmzxhxlrutklypm.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8Dhvi0M8P31FLB9kH5-RiA_5qyq9A0O";
const legacyCallback=typeof location!=="undefined"?legacyAuthCallbackKind(location.href):"";
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  // Keep the SDK\x27s existing project-scoped storage key and session across same-origin workspaces.
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

if(legacyCallback)bindLegacyAccountCallback(supabase.auth,legacyCallback,location.href,url=>location.replace(url));
