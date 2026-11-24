const subscription = { remove() {} };

export const AndroidImportance = { MAX: 4 };
export const AndroidNotificationVisibility = { PUBLIC: 1 };

export function setNotificationHandler() {}

export function addNotificationReceivedListener() {
  return subscription;
}

export function addNotificationResponseReceivedListener() {
  return subscription;
}

export async function scheduleNotificationAsync() {}

export async function getPermissionsAsync() {
  return { status: "denied" as const };
}

export async function requestPermissionsAsync() {
  return { status: "denied" as const };
}

export async function setNotificationChannelAsync() {}

export async function getExpoPushTokenAsync() {
  return { data: "" };
}

export async function getDevicePushTokenAsync() {
  return { data: "" };
}

export async function registerTaskAsync() {}
