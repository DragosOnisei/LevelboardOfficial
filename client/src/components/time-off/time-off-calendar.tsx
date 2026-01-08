import { useState, useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  isPast,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  getDay,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TimeOffEntry {
  date: Date;
  userId: string;
  userName: string;
  type: string;
  status: string;
}

interface Holiday {
  name: string;
  date: Date;
  country: string;
}

interface TimeOffCalendarProps {
  departmentId?: string;
  currentUserId?: string; // The currently logged-in user ID - for allowing selection of their approved dates
  mode: 'view' | 'select';
  selectedDates?: Date[];
  onDatesChange?: (dates: Date[]) => void;
  onMonthChange?: (date: Date) => void;
  holidays?: Holiday[];
  timeOffData?: TimeOffEntry[];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const TIME_OFF_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  PTO: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-500' },
  Sick: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300', dot: 'bg-red-500' },
  Remote: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-300', dot: 'bg-green-500' },
  UTO: { bg: 'bg-orange-100 dark:bg-orange-900/30', text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-500' },
  // Purple for approved time-off (distinguishes from amber holidays)
  Approved: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-500' },
};

function getYearOptions() {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let i = currentYear - 2; i <= currentYear + 2; i++) {
    years.push(i);
  }
  return years;
}

export function TimeOffCalendar({
  mode,
  currentUserId,
  selectedDates = [],
  onDatesChange,
  onMonthChange,
  holidays = [],
  timeOffData = [],
}: TimeOffCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  // Notify parent when month changes
  const updateMonth = (newMonth: Date) => {
    setCurrentMonth(newMonth);
    onMonthChange?.(newMonth);
  };

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentMonth]);

  const handlePrevMonth = () => {
    updateMonth(subMonths(currentMonth, 1));
  };

  const handleNextMonth = () => {
    updateMonth(addMonths(currentMonth, 1));
  };

  const handleMonthChange = (month: string) => {
    const newDate = new Date(currentMonth);
    newDate.setMonth(parseInt(month));
    updateMonth(newDate);
  };

  const handleYearChange = (year: string) => {
    const newDate = new Date(currentMonth);
    newDate.setFullYear(parseInt(year));
    updateMonth(newDate);
  };

  const isDateSelected = (date: Date): boolean => {
    return selectedDates.some(d => isSameDay(d, date));
  };

  const getHolidaysForDate = (date: Date): Holiday[] => {
    return holidays.filter(h => isSameDay(new Date(h.date), date));
  };

  const getTimeOffForDate = (date: Date): TimeOffEntry[] => {
    return timeOffData.filter(t => isSameDay(new Date(t.date), date));
  };

  // Check if a date has the current user's approved time-off
  const getUserApprovedTimeOffForDate = (date: Date): TimeOffEntry | undefined => {
    if (!currentUserId) return undefined;
    return timeOffData.find(t => 
      isSameDay(new Date(t.date), date) && 
      t.userId === currentUserId && 
      t.status === 'approved'
    );
  };

  const handleDateClick = (date: Date) => {
    if (mode !== 'select') return;
    
    const dayOfWeek = getDay(date);
    if (dayOfWeek === 0 || dayOfWeek === 6) return; // Don't allow weekend selection
    
    // Check if this is the user's approved day - allow selection for removal requests
    const userApprovedTimeOff = getUserApprovedTimeOffForDate(date);
    
    // For past dates, only allow clicking if it's the user's approved time-off
    if (isPast(date) && !isToday(date) && !userApprovedTimeOff) return;

    const isSelected = isDateSelected(date);
    let newSelectedDates: Date[];

    if (isSelected) {
      newSelectedDates = selectedDates.filter(d => !isSameDay(d, date));
    } else {
      newSelectedDates = [...selectedDates, date];
    }

    onDatesChange?.(newSelectedDates);
  };

  const renderDayContent = (date: Date) => {
    const dateHolidays = getHolidaysForDate(date);
    const timeOffs = getTimeOffForDate(date);
    const isSelected = isDateSelected(date);
    const isCurrentMonth = isSameMonth(date, currentMonth);
    const isPastDate = isPast(date) && !isToday(date);
    const isTodayDate = isToday(date);
    const dayOfWeek = getDay(date);
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday = 0, Saturday = 6
    const hasHolidays = dateHolidays.length > 0;
    
    // Check if this is the user's approved time-off (can be clicked for removal)
    const userApprovedTimeOff = getUserApprovedTimeOffForDate(date);
    const canClick = !isWeekend && (!isPastDate || userApprovedTimeOff);

    const dayClasses = cn(
      'relative flex flex-col items-center justify-start p-1 min-h-[60px] rounded-md transition-colors',
      isCurrentMonth && !isWeekend ? 'text-foreground' : 'text-muted-foreground/50',
      mode === 'select' && canClick && 'cursor-pointer hover-elevate',
      mode === 'select' && !canClick && 'cursor-not-allowed',
      isSelected && 'bg-primary/10 ring-2 ring-primary',
      hasHolidays && !isSelected && 'bg-amber-50 dark:bg-amber-900/20',
      isTodayDate && !isSelected && !hasHolidays && 'bg-muted'
    );

    const dayNumberClasses = cn(
      'text-sm font-medium',
      isTodayDate && 'bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center'
    );

    const hasTimeOffs = timeOffs.length > 0;
    const tooltipContent = (
      <div className="space-y-2 max-w-[200px]">
        {dateHolidays.map((holiday, idx) => (
          <div key={idx} className="text-amber-600 dark:text-amber-400 font-medium">
            {holiday.country === 'US' ? '🇺🇸' : holiday.country === 'RO' ? '🇷🇴' : ''} {holiday.name}
          </div>
        ))}
        {timeOffs.map((t, idx) => {
          const isApproved = t.status === 'approved';
          // Use purple for approved time-off
          const dotColor = isApproved ? 'bg-purple-500' : (TIME_OFF_COLORS[t.type]?.dot || 'bg-blue-500');
          const textColor = isApproved ? 'text-purple-700 dark:text-purple-300' : (TIME_OFF_COLORS[t.type]?.text || 'text-blue-700');
          return (
            <div key={idx} className="flex items-center gap-2">
              <div className={cn('w-2 h-2 rounded-full', dotColor)} />
              <span className="text-sm">{t.userName}</span>
              <Badge variant="outline" className={cn('text-xs', textColor)}>
                {t.type}
              </Badge>
            </div>
          );
        })}
      </div>
    );

    const dayElement = (
      <div
        className={dayClasses}
        onClick={() => handleDateClick(date)}
        data-testid={`calendar-day-${format(date, 'yyyy-MM-dd')}`}
      >
        <span className={dayNumberClasses}>{format(date, 'd')}</span>
        
        {(hasTimeOffs || hasHolidays) && (
          <div className="flex flex-col gap-0.5 mt-1 items-center">
            {dateHolidays.map((holiday, idx) => (
              <div key={idx} className="text-[10px] leading-none" title={holiday.name}>
                {holiday.country === 'US' ? (
                  <span>🇺🇸</span>
                ) : holiday.country === 'RO' ? (
                  <span>🇷🇴</span>
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                )}
              </div>
            ))}
            {hasTimeOffs && (
              <div className="flex flex-wrap gap-0.5 justify-center">
                {timeOffs.slice(0, 3).map((t, idx) => {
                  // Use purple for approved time-off to distinguish from holidays (amber)
                  const isApproved = t.status === 'approved';
                  const dotColor = isApproved ? 'bg-purple-500' : (TIME_OFF_COLORS[t.type]?.dot || 'bg-blue-500');
                  return (
                    <div
                      key={idx}
                      className={cn('w-1.5 h-1.5 rounded-full', dotColor)}
                    />
                  );
                })}
                {timeOffs.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">+{timeOffs.length - 3}</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );

    if (hasTimeOffs || hasHolidays) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            {dayElement}
          </TooltipTrigger>
          <TooltipContent side="top" align="center">
            {tooltipContent}
          </TooltipContent>
        </Tooltip>
      );
    }

    return dayElement;
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">
              {mode === 'select' ? 'Select Dates' : 'Time Off Calendar'}
            </CardTitle>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={handlePrevMonth}
              data-testid="calendar-prev-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <div className="flex items-center gap-2">
              <Select
                value={currentMonth.getMonth().toString()}
                onValueChange={handleMonthChange}
              >
                <SelectTrigger className="w-[120px]" data-testid="calendar-month-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((month, idx) => (
                    <SelectItem key={month} value={idx.toString()}>
                      {month}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select
                value={currentMonth.getFullYear().toString()}
                onValueChange={handleYearChange}
              >
                <SelectTrigger className="w-[90px]" data-testid="calendar-year-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getYearOptions().map(year => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <Button
              variant="outline"
              size="icon"
              onClick={handleNextMonth}
              data-testid="calendar-next-month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        {mode === 'select' && selectedDates.length > 0 && (
          <div className="flex items-center gap-2 mt-3">
            <Badge variant="secondary" data-testid="selected-days-count">
              {selectedDates.length} day{selectedDates.length !== 1 ? 's' : ''} selected
            </Badge>
          </div>
        )}
      </CardHeader>
      
      <CardContent>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map(day => (
            <div
              key={day}
              className="text-center text-sm font-medium text-muted-foreground py-2"
            >
              {day}
            </div>
          ))}
          
          {calendarDays.map((date, idx) => (
            <div key={idx}>
              {renderDayContent(date)}
            </div>
          ))}
        </div>
        
        <div className="flex items-center gap-4 mt-6 pt-4 border-t flex-wrap">
          <div className="text-sm text-muted-foreground">Legend:</div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-purple-500" />
            <span className="text-sm">Approved Time Off</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">🇺🇸</span>
            <span className="text-sm">US Holiday</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">🇷🇴</span>
            <span className="text-sm">RO Holiday</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
