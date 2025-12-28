import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, Target, Users, TrendingUp, Zap, Award } from "lucide-react";
import { SiGoogle, SiApple, SiGithub } from "react-icons/si";

export default function LandingPage() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent/10" />
        <div className="relative container mx-auto px-4 py-16 sm:py-24">
          <div className="text-center max-w-3xl mx-auto">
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
                onClick={handleLogin}
                className="gap-2 min-w-[200px]"
                data-testid="button-login"
              >
                <Zap className="w-5 h-5" />
                Get Started
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Sign in with Google, GitHub, Apple, or email
            </p>
            <div className="flex items-center justify-center gap-4 mt-3">
              <SiGoogle className="w-5 h-5 text-muted-foreground" />
              <SiGithub className="w-5 h-5 text-muted-foreground" />
              <SiApple className="w-5 h-5 text-muted-foreground" />
            </div>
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
              onClick={handleLogin}
              data-testid="button-cta-login"
            >
              Sign In to Get Started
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
