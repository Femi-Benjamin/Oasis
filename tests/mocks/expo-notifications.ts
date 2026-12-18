export const SchedulableTriggerInputTypes = {
  DAILY: "daily",
  TIME_INTERVAL: "timeInterval",
  DATE: "date",
} as const;

type ScheduledItem = {
  identifier: string;
  content: {
    title?: string;
    body?: string;
    data?: Record<string, unknown>;
  };
  trigger: unknown;
};

let permissionStatus: "granted" | "denied" | "undetermined" = "granted";
let requestStatus: "granted" | "denied" | "undetermined" = "granted";
let failNextSchedule = false;
let nextId = 1;
const scheduled = new Map<string, ScheduledItem>();

export function __resetNotificationsMock(): void {
  permissionStatus = "granted";
  requestStatus = "granted";
  failNextSchedule = false;
  nextId = 1;
  scheduled.clear();
}

export function __setPermissionState(
  existing: "granted" | "denied" | "undetermined",
  afterRequest: "granted" | "denied" | "undetermined" = existing,
): void {
  permissionStatus = existing;
  requestStatus = afterRequest;
}

export function __setFailNextSchedule(fail: boolean): void {
  failNextSchedule = fail;
}

export function __seedScheduledNotification(item: ScheduledItem): void {
  scheduled.set(item.identifier, item);
}

export function __getScheduledSnapshot(): ScheduledItem[] {
  return Array.from(scheduled.values());
}

export const AndroidImportance = { DEFAULT: 3 } as const;

export async function setNotificationChannelAsync(): Promise<void> {}

export function setNotificationHandler(): void {}

export async function getPermissionsAsync(): Promise<{
  status: "granted" | "denied" | "undetermined";
}> {
  return { status: permissionStatus };
}

export async function requestPermissionsAsync(): Promise<{
  status: "granted" | "denied" | "undetermined";
}> {
  permissionStatus = requestStatus;
  return { status: requestStatus };
}

export async function scheduleNotificationAsync(request: {
  content: ScheduledItem["content"];
  trigger: unknown;
}): Promise<string> {
  if (failNextSchedule) {
    failNextSchedule = false;
    throw new Error("Simulated scheduling failure");
  }
  const identifier = `mock-notif-${nextId++}`;
  scheduled.set(identifier, {
    identifier,
    content: request.content,
    trigger: request.trigger,
  });
  return identifier;
}

export async function cancelScheduledNotificationAsync(
  identifier: string,
): Promise<void> {
  scheduled.delete(identifier);
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  throw new Error(
    "cancelAllScheduledNotificationsAsync must not be called by OASIS",
  );
}

export async function getAllScheduledNotificationsAsync(): Promise<
  ScheduledItem[]
> {
  return Array.from(scheduled.values());
}
