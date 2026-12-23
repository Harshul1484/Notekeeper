import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Vercel's Supabase integration names the variables differently; any spelling works, and only the public pair is read.
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const pick = (...names: string[]) => JSON.stringify(names.map((n) => env[n]).find(Boolean) ?? "");
  return {
    plugins: [react(), tailwindcss()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": pick("VITE_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": pick("VITE_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    },
    build: {
      rolldownOptions: {
        output: {
          // Long-lived libraries get their own chunks so they stay cached across deploys.
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: "radix", test: /node_modules[\\/](@radix-ui|@floating-ui|react-remove-scroll|react-remove-scroll-bar|react-style-singleton|use-callback-ref|use-sidecar|aria-hidden|tslib)[\\/]/ },
              { name: "pdfjs", test: /node_modules[\\/]pdfjs-dist[\\/]/ },
              { name: "editor", test: /node_modules[\\/](@tiptap|prosemirror-[a-z-]+)[\\/]/ },
              { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
            ],
          },
        },
      },
    },
  };
});
