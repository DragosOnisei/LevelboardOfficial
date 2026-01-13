import { motion } from "framer-motion";
import { Coins, ArrowUp, ArrowDown, Clock, Gift, ShoppingCart, Calendar, Briefcase } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { format } from "date-fns";
import type { CoinTransaction } from "@shared/schema";

interface RewardedBy {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

const SOURCE_CONFIG: Record<string, { label: string; icon: typeof Coins; color: string }> = {
  overtime: { label: "Overtime Work", icon: Clock, color: "text-blue-600 dark:text-blue-400" },
  weekend_bonus: { label: "Weekend Bonus", icon: Clock, color: "text-purple-600 dark:text-purple-400" },
  holiday_bonus: { label: "Holiday Bonus", icon: Calendar, color: "text-pink-600 dark:text-pink-400" },
  owner_reward: { label: "Owner Reward", icon: Gift, color: "text-green-600 dark:text-green-400" },
  time_off_request: { label: "Time Off Request", icon: Calendar, color: "text-orange-600 dark:text-orange-400" },
  time_off_refund: { label: "Time Off Refund", icon: Calendar, color: "text-teal-600 dark:text-teal-400" },
  marketplace_purchase: { label: "Marketplace Purchase", icon: ShoppingCart, color: "text-red-600 dark:text-red-400" },
  marketplace_refund: { label: "Marketplace Refund", icon: ShoppingCart, color: "text-emerald-600 dark:text-emerald-400" },
  manual_adjust: { label: "Manual Adjustment", icon: Briefcase, color: "text-gray-600 dark:text-gray-400" },
};

function TransactionCard({ transaction }: { transaction: CoinTransaction }) {
  const isPositive = transaction.deltaCoins > 0;
  const config = SOURCE_CONFIG[transaction.source] || { 
    label: transaction.source, 
    icon: Coins, 
    color: "text-gray-600 dark:text-gray-400" 
  };
  const Icon = config.icon;
  
  const metadata = transaction.metadata as { rewardedBy?: RewardedBy } | null;
  const rewardedBy = metadata?.rewardedBy;
  const isOwnerReward = transaction.source === "owner_reward" && rewardedBy;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-4 p-4 rounded-lg border bg-card hover-elevate"
    >
      {isOwnerReward ? (
        <Avatar className="h-10 w-10">
          <AvatarImage src={rewardedBy.avatarUrl || undefined} alt={rewardedBy.displayName} />
          <AvatarFallback className="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400">
            {rewardedBy.displayName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
          </AvatarFallback>
        </Avatar>
      ) : (
        <div className={`p-2 rounded-full ${isPositive ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
          <Icon className={`h-5 w-5 ${config.color}`} />
        </div>
      )}
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {isOwnerReward ? (
            <span className="font-medium">Reward from {rewardedBy.displayName}</span>
          ) : (
            <span className="font-medium">{config.label}</span>
          )}
        </div>
        {transaction.description && (
          <p className="text-sm text-muted-foreground truncate mt-0.5">
            {transaction.description}
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          {transaction.occurredAt ? format(new Date(transaction.occurredAt), "PPP 'at' p") : "Unknown date"}
        </p>
      </div>
      
      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-1 font-semibold ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
          {isPositive ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
          <span>{isPositive ? '+' : ''}{transaction.deltaCoins}</span>
        </div>
        <Coins className="h-4 w-4 text-amber-500" />
      </div>
    </motion.div>
  );
}

export default function CoinActivityPage() {
  const { user } = useAuth();
  
  const { data: transactions = [], isLoading } = useQuery<CoinTransaction[]>({
    queryKey: ["/api/coins/transactions"],
    enabled: !!user,
  });

  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/coins/balance"],
    enabled: !!user,
  });
  const balance = balanceData?.balance ?? 0;

  const totalEarned = transactions.filter(t => t.deltaCoins > 0).reduce((sum, t) => sum + t.deltaCoins, 0);
  const totalSpent = transactions.filter(t => t.deltaCoins < 0).reduce((sum, t) => sum + Math.abs(t.deltaCoins), 0);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Coins className="h-6 w-6 text-amber-500" />
          Coin Activity
        </h1>
        <p className="text-muted-foreground">
          Track your coin earnings and spending
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Balance</CardDescription>
            <CardTitle className="text-3xl flex items-center gap-2">
              <Coins className="h-6 w-6 text-amber-500" />
              {balance.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Earned</CardDescription>
            <CardTitle className="text-3xl text-green-600 dark:text-green-400 flex items-center gap-2">
              <ArrowUp className="h-6 w-6" />
              +{totalEarned.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Spent</CardDescription>
            <CardTitle className="text-3xl text-red-600 dark:text-red-400 flex items-center gap-2">
              <ArrowDown className="h-6 w-6" />
              -{totalSpent.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>
            All your coin transactions in chronological order
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {transactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Coins className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No transactions yet</p>
              <p className="text-sm">Start earning coins through overtime work or owner rewards!</p>
            </div>
          ) : (
            transactions.map((transaction) => (
              <TransactionCard key={transaction.id} transaction={transaction} />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
