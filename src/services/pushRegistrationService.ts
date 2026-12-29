import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { supabase } from "../../lib/supabase";

const TOKEN_KEY = "sapujagat.pushToken";

export async function registerDevicePushToken(
  token: string,
  userId: string
): Promise<void> {
  if (Platform.OS === "web") return;

  const previousToken =
    await SecureStore.getItemAsync(TOKEN_KEY);

  if (previousToken && previousToken !== token) {
    const { error } = await supabase.rpc(
      "unregister_device_push_token",
      { p_token: previousToken }
    );

    if (error) throw error;
  }

  await SecureStore.setItemAsync(TOKEN_KEY, token);

  const { error } = await supabase.rpc(
    "register_device_push_token",
    {
      p_token: token,
      p_user_id: userId,
    }
  );

  if (error) throw error;
}

export async function unregisterStoredPushToken(): Promise<void> {
  if (Platform.OS === "web") return;

  const token =
    await SecureStore.getItemAsync(TOKEN_KEY);

  if (!token) return;

  const { error } = await supabase.rpc(
    "unregister_device_push_token",
    {
      p_token: token,
    }
  );

  if (error) throw error;

  await SecureStore.deleteItemAsync(TOKEN_KEY);
}