import { Navigate } from "react-router-dom";
import { useAuth } from "@/store/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function MembrePage() {
  const { user } = useAuth();
  if (user && user.role !== "MEMBRE") {
    return <Navigate to="/dashboard" replace />;
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/40 p-4">
      <Card className="max-w-lg w-full">
        <CardHeader>
          <CardTitle>Espace membre</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            Bonjour {user?.email}. Votre rôle ({user?.role}) ne donne pas accès au
            tableau de bord complet. Contactez la direction pour obtenir des droits
            étendus si nécessaire.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
