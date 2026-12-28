export type Person = {
  id: string;
  name: string;
  handle: string;
  color: number;
  seen?: number;
  photo?: string;
  lastRead?: number;
  typing?: number;
};
export type Note = {
  id: number;
  room: string;
  author: string;
  body: string;
  created: number;
  changed?: number;
  reply?: number;
  file?: string;
  mime?: string;
  quote?: string;
  quotedBy?: string;
  quoteMime?: string;
  react?: Record<string, string>;
};
export type Room = {
  id: string;
  kind: "group" | "direct" | "saved";
  title: string;
  people: Person[];
  pinned: number;
  unread: number;
  created: number;
  last?: Note;
  photo?: string;
};
export type Snapshot = {
  me: Person | null;
  rooms: Room[];
  messages: Note[];
  room: string;
  more: boolean;
};
export const reactions = ["❤️", "👍", "🔥", "😂", "😮", "👏", "💯", "😢"];
export const colors = [
  "#2588f8",
  "#8661e9",
  "#ec6d45",
  "#20ad98",
  "#dc508c",
  "#6073d9",
  "#379dcc",
  "#bb7b42",
];
export const limit = 6 * 1024 * 1024;
export const formats = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "audio/mp4",
  "audio/webm",
  "audio/ogg",
];
