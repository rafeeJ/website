import { getCollection } from "astro:content";
import readingTime from "reading-time";

export async function getPosts() {
  const posts = await getCollection("blog");
  return posts
    .map((post) => ({ ...post, readingTime: readingTime(post.body ?? "").text }))
    .sort((a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime());
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
