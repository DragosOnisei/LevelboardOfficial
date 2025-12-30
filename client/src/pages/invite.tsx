import { useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, TrendingUp, AlertCircle, CheckCircle2, Clock, XCircle, Loader2 } from "lucide-react";
import { SiGoogle } from "react-icons/si";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Key for storing pending invitation token in localStorage
const PENDING_INVITATION_KEY = "levelboard_pending_invitation";

interface InvitationDetails {
  id: string;
  email: string;
  status: string;
  expiresAt: string;
  department: { id: string; name: string; description: string | null } | null;
  house: { id: string; name: string; description: string | null; color: string | null; icon: string | null } | null;
  careerPath: { id: string; name: string; description: string | null } | null;
  company: { id: string; name: string; logo: string | null } | null;
}

interface InvitationError {
  error: string;
  expectedEmail?: string;
  actualEmail?: string;
}

export default function InvitePage() {
  const params = useParams<{ token: string }>();
  const [location, setLocation] = useLocation();
  const { authUser, isLoading: isAuthLoading } = useAuth();
  const { toast } = useToast();

  // Extract token from URL path if useParams doesn't work (when rendered outside Router)
  const token = params?.token || location.split('/invite/')[1]?.split('?')[0];

  // Debug: Show token if no token found
  if (!token) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Invalid Invitation Link</h2>
            <p className="text-muted-foreground mb-6">
              The invitation link appears to be malformed. Please check the link and try again.
            </p>
            <Button 
              variant="outline" 
              onClick={() => setLocation("/")}
              data-testid="button-go-home"
            >
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { data: invitation, isLoading, error, isError } = useQuery<InvitationDetails>({
    queryKey: ["/api/invitations", token],
    queryFn: async () => {
      const response = await fetch(`/api/invitations/${token}`);
      if (!response.ok) {
        const errorData = await response.json();
        const err = new Error(errorData.error || "Failed to load invitation") as Error & { status: number };
        err.status = response.status;
        throw err;
      }
      return response.json();
    },
    retry: false,
    enabled: !!token,
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/invitations/${token}/accept`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to accept invitation");
      }
      return response.json();
    },
    onSuccess: () => {
      // Set flag to trigger employee tour on dashboard
      localStorage.setItem("levelboard_show_employee_tour", "true");
      // Clear pending invitation
      localStorage.removeItem(PENDING_INVITATION_KEY);
      // Invalidate auth to refresh user state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      // Redirect immediately to dashboard
      setLocation("/");
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to accept invitation",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const handleGoogleLogin = () => {
    // Store token in localStorage before OAuth redirect (session may not persist)
    localStorage.setItem(PENDING_INVITATION_KEY, token);
    window.location.href = `/api/auth/google?returnTo=/invite/${token}`;
  };

  const handleAcceptInvitation = () => {
    acceptMutation.mutate();
  };

  const isAuthenticated = !!authUser;
  const emailMatches = authUser && invitation && authUser.email?.toLowerCase() === invitation.email.toLowerCase();
  
  // Track if we've already triggered auto-accept to prevent double-calls
  const autoAcceptTriggered = useRef(false);

  // Auto-accept invitation when user returns from OAuth with matching email
  useEffect(() => {
    if (isAuthenticated && emailMatches && invitation && !acceptMutation.isPending && !acceptMutation.isSuccess && !autoAcceptTriggered.current) {
      autoAcceptTriggered.current = true;
      // Clear the pending invitation from localStorage
      localStorage.removeItem(PENDING_INVITATION_KEY);
      // Auto-accept the invitation
      acceptMutation.mutate();
    }
  }, [isAuthenticated, emailMatches, invitation, acceptMutation.isPending, acceptMutation.isSuccess]);

  if (isLoading || isAuthLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center">
            <Skeleton className="h-16 w-16 rounded-lg mx-auto mb-4" />
            <Skeleton className="h-8 w-48 mx-auto mb-2" />
            <Skeleton className="h-5 w-64 mx-auto" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-10 w-full mt-6" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError) {
    const errorStatus = (error as Error & { status?: number })?.status;
    const errorMessage = error?.message || "An error occurred";

    let icon = <AlertCircle className="h-12 w-12 text-destructive" />;
    let title = "Invitation Error";
    let description = errorMessage;

    if (errorStatus === 404) {
      icon = <XCircle className="h-12 w-12 text-destructive" />;
      title = "Invitation Not Found";
      description = "This invitation link is invalid or has been removed.";
    } else if (errorStatus === 410) {
      if (errorMessage.includes("expired")) {
        icon = <Clock className="h-12 w-12 text-muted-foreground" />;
        title = "Invitation Expired";
        description = "This invitation has expired. Please contact your manager for a new invitation.";
      } else {
        icon = <CheckCircle2 className="h-12 w-12 text-muted-foreground" />;
        title = "Invitation Already Used";
        description = "This invitation has already been accepted. If this was you, try signing in.";
      }
    }

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="py-12 text-center">
            <div className="flex justify-center mb-4">
              {icon}
            </div>
            <h2 className="text-2xl font-semibold mb-2">{title}</h2>
            <p className="text-muted-foreground mb-6">{description}</p>
            <Button 
              variant="outline" 
              onClick={() => setLocation("/")}
              data-testid="button-go-home"
            >
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!invitation) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          {invitation.company?.logo ? (
            <img 
              src={invitation.company.logo} 
              alt={invitation.company.name}
              className="h-16 w-16 object-contain mx-auto mb-4"
              data-testid="img-company-logo"
            />
          ) : (
            <div className="h-16 w-16 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Building2 className="h-8 w-8 text-primary" />
            </div>
          )}
          <CardTitle className="text-2xl" data-testid="text-company-name">
            {invitation.company?.name || "Your New Team"}
          </CardTitle>
          <CardDescription className="text-lg" data-testid="text-invitation-message">
            You've been invited to join {invitation.company?.name || "the team"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {invitation.department && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10 shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">Department</span>
                  <Badge variant="secondary" data-testid="badge-department">
                    {invitation.department.name}
                  </Badge>
                </div>
                {invitation.department.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {invitation.department.description}
                  </p>
                )}
              </div>
            </div>
          )}

          {invitation.house && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10 shrink-0">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">House</span>
                  <Badge variant="secondary" data-testid="badge-house">
                    {invitation.house.name}
                  </Badge>
                </div>
                {invitation.house.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {invitation.house.description}
                  </p>
                )}
              </div>
            </div>
          )}

          {invitation.careerPath && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10 shrink-0">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">Career Path</span>
                  <Badge variant="secondary" data-testid="badge-career-path">
                    {invitation.careerPath.name}
                  </Badge>
                </div>
                {invitation.careerPath.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {invitation.careerPath.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t">
            <p className="text-sm text-muted-foreground text-center mb-4">
              This invitation is for <span className="font-medium text-foreground" data-testid="text-expected-email">{invitation.email}</span>
            </p>

            {!isAuthenticated ? (
              <Button 
                size="lg" 
                className="w-full gap-2"
                onClick={handleGoogleLogin}
                data-testid="button-sign-in-google"
              >
                <SiGoogle className="w-5 h-5" />
                Sign in with Google
              </Button>
            ) : emailMatches ? (
              <Button 
                size="lg" 
                className="w-full gap-2"
                onClick={handleAcceptInvitation}
                disabled={acceptMutation.isPending}
                data-testid="button-accept-invitation"
              >
                {acceptMutation.isPending ? (
                  "Accepting..."
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Accept Invitation
                  </>
                )}
              </Button>
            ) : (
              <Alert variant="destructive" data-testid="alert-email-mismatch">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Email Mismatch</AlertTitle>
                <AlertDescription>
                  You're signed in as <span className="font-medium">{authUser?.email}</span> but this invitation is for <span className="font-medium">{invitation.email}</span>. Please sign in with the correct account.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
