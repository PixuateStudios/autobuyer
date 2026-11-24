import * as Notifications from "@/lib/notifications";
import * as TaskManager from "expo-task-manager";

export const CALL_NOTIFICATION_TASK = "AQ_INCOMING_CALL";

TaskManager.defineTask(CALL_NOTIFICATION_TASK, async ({ error }) => {
  if (error) {
    console.error("[Carloop] Incoming-call background task", error);
  }
});

export async function registerCallBackgroundTask() {
  try {
    await Notifications.registerTaskAsync(CALL_NOTIFICATION_TASK);
  } catch (error) {
    console.warn("[Carloop] Could not register background call task", error);
  }
}
