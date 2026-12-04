import type { Block } from "./blocks";

export type MediaDTO = {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
  focalX: number;
  focalY: number;
  createdAt: string;
};

export type ProjectDTO = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  intro: string;
  client: string;
  year: number | null;
  role: string;
  team: string;
  timeline: string;
  stack: string[];
  tags: string[];
  color: string;
  cover: MediaDTO | null;
  blocks: Block[];
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  sortOrder: number;
  liveUrl: string | null;
  repoUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  updatedAt: string;
};
