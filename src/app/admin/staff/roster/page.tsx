import React from 'react';
import { auth } from '@/auth';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { listLiveStaffMembers } from '@/modules/auth/application/staff-directory.service';
import { getHolidayListsAction } from '@/modules/roster/application/holiday.action';
import { listLeaveApplicationsAction, getLeaveTypesAction } from '@/modules/roster/application/leave.action';
import { getAllStaffSchedulesAction } from '@/modules/roster/application/staff-schedule.action';
import { RosterCalendarView } from './views/RosterCalendarView';
import { LeavesApprovalView } from './views/LeavesApprovalView';
import { DelayPermissionsView } from './views/DelayPermissionsView';
import { Calendar, Users, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';

export const metadata = {
  title: 'جدول دوام الطاقم والإجازات | نيوتري شيفت',
  description: 'إدارة مواعيد العمل، فترات الاستراحة، طلبات الإجازات، وأذونات التأخير لطاقم العيادة',
};

export default async function StaffRosterPage() {
  await requirePermission('admin:settings:staff_roles');

  const session = await auth();
  const currentUserId = session?.user?.email || 'admin@nutri-shift.com';
  const currentUserName = session?.user?.name || 'مدير النظام';

  // Fetch initial data
  const [staffResult, holidayRes, leaveAppsRes, leaveTypesRes, schedulesRes] = await Promise.all([
    listLiveStaffMembers().then(
      (staffList) => ({ staffList, error: null as string | null }),
      (err: unknown) => ({
        staffList: [] as Awaited<ReturnType<typeof listLiveStaffMembers>>,
        error: err instanceof Error ? err.message : 'تعذر تحميل قائمة الطاقم من ERPNext',
      })
    ),
    getHolidayListsAction(),
    listLeaveApplicationsAction(),
    getLeaveTypesAction(),
    getAllStaffSchedulesAction(),
  ]);

  const staff = staffResult.staffList;
  const staffLoadError = staffResult.error;
  const holidayLists = holidayRes.success && holidayRes.lists ? holidayRes.lists : [];
  const leaveApps = leaveAppsRes.success && leaveAppsRes.applications ? leaveAppsRes.applications : [];
  const leaveTypes = leaveTypesRes.success && leaveTypesRes.types ? leaveTypesRes.types : [];
  const schedulesMap = schedulesRes.success && schedulesRes.schedulesMap ? schedulesRes.schedulesMap : {};

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-600" />
            <span>{ROSTER_COPY_AR.header.title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {ROSTER_COPY_AR.header.subtitle}
          </p>
        </div>
        <Badge variant="outline" className="text-[11px] px-2.5 py-0.5 font-bold border-purple-200 text-purple-700 bg-purple-50">
          Roster & Attendance Center
        </Badge>
      </div>

      {staffLoadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700"
        >
          {staffLoadError}
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="calendar" className="space-y-4" dir="rtl">
        <div className="w-full flex items-center justify-start border-b border-slate-200/70 pb-3">
          <TabsList className="h-11 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80 flex items-center justify-start gap-1.5 shadow-2xs">
            <TabsTrigger
              value="calendar"
              className="text-xs font-bold gap-2 px-4 py-2 rounded-xl data-[state=active]:bg-white data-[state=active]:text-purple-700 data-[state=active]:shadow-xs transition-all flex items-center"
            >
              <Calendar className="w-4 h-4 text-purple-600" />
              <span>{ROSTER_COPY_AR.tabs.calendar}</span>
            </TabsTrigger>
            <TabsTrigger
              value="leaves"
              className="text-xs font-bold gap-2 px-4 py-2 rounded-xl data-[state=active]:bg-white data-[state=active]:text-purple-700 data-[state=active]:shadow-xs transition-all flex items-center"
            >
              <Users className="w-4 h-4 text-purple-600" />
              <span>{ROSTER_COPY_AR.tabs.leaves}</span>
            </TabsTrigger>
            <TabsTrigger
              value="delays"
              className="text-xs font-bold gap-2 px-4 py-2 rounded-xl data-[state=active]:bg-white data-[state=active]:text-purple-700 data-[state=active]:shadow-xs transition-all flex items-center"
            >
              <Clock className="w-4 h-4 text-purple-600" />
              <span>{ROSTER_COPY_AR.tabs.delays}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="calendar">
          <RosterCalendarView
            staffList={staff}
            holidayLists={holidayLists}
            leaveApplications={leaveApps}
            initialSchedulesMap={schedulesMap}
          />
        </TabsContent>

        <TabsContent value="leaves">
          <LeavesApprovalView
            initialApplications={leaveApps}
            availableLeaveTypes={leaveTypes}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
          />
        </TabsContent>

        <TabsContent value="delays">
          <DelayPermissionsView
            initialPermissions={[]}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
