import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trophy, Target, Users, TrendingUp, Zap, Award, AlertTriangle, XCircle } from "lucide-react";
import { SiGoogle } from "react-icons/si";
import { useEffect, useState } from "react";

export default function LandingPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const errorParam = urlParams.get("error");
    if (errorParam === "account_blocked") {
      setError("Your account has been removed from this organization and you cannot log in. Please contact your administrator if you believe this is an error.");
    } else if (errorParam === "auth_failed") {
      setError("Authentication failed. Please try again.");
    }
    // Clear the error from URL to prevent showing it on refresh
    if (errorParam) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent/10" />
        <div className="relative container mx-auto px-4 py-16 sm:py-24">
          <div className="text-center max-w-3xl mx-auto">
            {error && (
              <Alert variant="destructive" className="mb-6 text-left">
                <XCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="flex items-center justify-center gap-3 mb-6">
              <div className="flex items-center justify-center w-14 h-14 rounded-lg bg-primary/10">
                <Trophy className="w-8 h-8 text-primary" />
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
                Levelboard
              </h1>
            </div>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Transform employee development into an engaging journey. Track progress, earn achievements, and level up your career.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button 
                size="lg" 
                onClick={handleGoogleLogin}
                className="gap-2 min-w-[200px]"
                data-testid="button-login"
              >
                <SiGoogle className="w-5 h-5" />
                Sign in with Google
              </Button>
            </div>
            {import.meta.env.DEV && (
              <div className="mt-4 flex flex-col gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => window.location.href = "/api/auth/dev-login"}
                  className="gap-2"
                  data-testid="button-dev-login"
                >
                  Dev Login (John Doe - Owner)
                </Button>
                <div className="flex gap-2 justify-center flex-wrap">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = "/api/auth/dev-login-manager"}
                    className="gap-2"
                    data-testid="button-dev-login-manager"
                  >
                    Dev Login (John Manager)
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = "/api/auth/dev-login-hr"}
                    className="gap-2"
                    data-testid="button-dev-login-hr"
                  >
                    Dev Login (John HR)
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = "/api/auth/dev-login-accountant"}
                    className="gap-2"
                    data-testid="button-dev-login-accountant"
                  >
                    Dev Login (John Accountant)
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = "/api/auth/dev-login-staff"}
                    className="gap-2"
                    data-testid="button-dev-login-staff"
                  >
                    Dev Login (John Staff)
                  </Button>
                </div>
              </div>
            )}
            <p className="text-sm text-muted-foreground mt-6">
              Secure authentication powered by Google
            </p>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-4 py-16">
        <h2 className="text-2xl font-semibold text-center mb-12">
          Everything you need to gamify employee growth
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <Target className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">XP & Leveling</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Earn experience points for completing tasks, tutorials, and achieving goals. Watch your level grow.
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <Award className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Badges & Achievements</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Collect badges for milestones and special accomplishments. Showcase your achievements.
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Team Leaderboards</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Compete with colleagues in a friendly environment. See where you rank among peers.
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Skill Trees</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Visualize your career path. Unlock new skills and advance through your professional journey.
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <Trophy className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Career Progression</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Track your journey from entry level to leadership. Preserve progress across department changes.
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                  <Zap className="w-5 h-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Manager Dashboard</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Managers get powerful tools to track team progress, approve achievements, and award bonuses.
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* CTA Section */}
      <div className="container mx-auto px-4 py-16">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="py-12 text-center">
            <h2 className="text-2xl font-semibold mb-4">
              Ready to level up your team?
            </h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              Join companies using Levelboard to boost engagement and track employee development in a fun, gamified way.
            </p>
            <Button 
              size="lg" 
              onClick={handleGoogleLogin}
              className="gap-2"
              data-testid="button-cta-login"
            >
              <SiGoogle className="w-5 h-5" />
              Sign in with Google
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>Levelboard - Gamified Employee Progression Tracking</p>
        </div>
      </footer>
    </div>
  );
}
