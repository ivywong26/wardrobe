import Link from "next/link";
import UploadQueue from "./UploadQueue";

export default function NewItems() {
  return (
    <main className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href="/" className="text-sm text-muted">
          ← Wardrobe
        </Link>
        <h1 className="text-xl font-semibold">Add items</h1>
      </header>
      <UploadQueue />
    </main>
  );
}
