import Navbar from "@/components/Dashboard/Navbar";
import Sidebar from "@/components/Dashboard/Sidebar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell flex flex-col min-h-screen bg-gray-900 overflow-x-clip">
      <main className="flex-1 pt-[72px] pb-6 md:p-0 min-w-0">
        <Navbar />
        <Sidebar />
        {children}
      </main>
    </div>
  );
}
