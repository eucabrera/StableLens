import { Logo } from "@/components/Logo";

export default function InviteLayout({ children }: LayoutProps<"/invite">) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-md flex-col gap-6">
        <Logo />
        {children}
      </div>
    </main>
  );
}
