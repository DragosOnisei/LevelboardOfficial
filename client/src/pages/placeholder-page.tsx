import { motion } from "framer-motion";
import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

export default function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  const [, setLocation] = useLocation();

  return (
    <div className="p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Card className="max-w-md text-center">
          <CardContent className="pt-8 pb-6 px-8">
            <div className="flex justify-center mb-4">
              <div className="p-4 rounded-full bg-muted">
                <Construction className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <h2 className="text-xl font-semibold mb-2">{title}</h2>
            <p className="text-muted-foreground mb-6">
              {description || "This feature is coming soon. Check back later!"}
            </p>
            <Button
              variant="outline"
              onClick={() => setLocation("/")}
              data-testid="button-back-to-dashboard"
            >
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
