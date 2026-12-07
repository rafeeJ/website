import { useEffect, useState } from "react";
import { GitHubCalendar } from "react-github-calendar";
import { getResolvedTheme, onThemeChange, type ResolvedTheme } from "@rafee/ui/theme";

/** Rendered client-only (`client:only="react"`) since the theme is only known in the browser. */
export default function GithubCalendar({ username }: { username: string }) {
  const [theme, setTheme] = useState<ResolvedTheme>(getResolvedTheme);
  useEffect(() => onThemeChange(setTheme), []);
  return <GitHubCalendar username={username} colorScheme={theme} />;
}
