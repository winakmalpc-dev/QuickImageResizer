import { ThemeToggle } from "./theme-toggle";
import { ImageIcon } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b sticky top-0 bg-background/95 backdrop-blur-sm z-10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-3">
             <div className="p-2 bg-primary rounded-lg">
                <ImageIcon className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">QuickImageResizer</h1>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
