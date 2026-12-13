import { AppPagesTabs } from "@/components/AppPagesTabs";
import PageHeader from "@/components/PageHeader";

export default function AppPagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-none">
      <PageHeader
        className="mb-5"
        eyebrow="The storefront"
        title="App pages"
        description="Heroes, films, and copy — grouped by page."
      />
      <AppPagesTabs />
      {children}
    </div>
  );
}
