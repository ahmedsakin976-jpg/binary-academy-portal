import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Phone, AlertCircle, TrendingDown, CheckCircle2, ChevronRight, User } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { PageHeader, Skeleton, Input, Select } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";
type Student = { 
  id: string; 
  full_name: string; 
  phone: string; 
  branch: Branch | null; 
  status: "active" | "dropped";
  // Mocking vital signs for the UI - wire these up to your real views/RPCs
  vital_attendance_pct?: number; 
  vital_pending_fee?: boolean;
};

const getInitials = (name: string) => name.substring(0, 2).toUpperCase();

export default function AdminStudentList() {
  const { profile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    // Fetch base students
    const { data, error } = await supabase
      .from("students")
      .select("id, full_name, phone, branch, status")
      .order("full_name");

    if (!error && data) {
      // Simulate "Vital Signs" data mapping (Replace with your actual left joins or RPC logic)
      const enhancedData = data.map(s => ({
        ...s,
        vital_attendance_pct: Math.floor(Math.random() * 40) + 60, // Mock: 60-100%
        vital_pending_fee: Math.random() > 0.8, // Mock: 20% chance of pending fee
      }));
      setStudents(enhancedData as Student[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (profile?.role === "admin") void loadStudents();
  }, [profile?.role, loadStudents]);

  const filteredStudents = students.filter(s => {
    const matchesSearch = s.full_name.toLowerCase().includes(search.toLowerCase()) || s.phone.includes(search);
    const matchesBranch = branchFilter === "all" || s.branch === branchFilter;
    return matchesSearch && matchesBranch;
  });

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8 md:py-10 min-h-screen bg-slate-50/50">
      
      {/* Premium Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Students</h1>
          <p className="text-sm font-bold text-slate-400 mt-2 uppercase tracking-widest">Directory & Vital Signs</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text"
              placeholder="Search name or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
            />
          </div>
          <select 
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="w-full sm:w-48 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
          >
            <option value="all">All Branches</option>
            <option value="muktarpara">Muktarpara</option>
            <option value="satpai">Satpai</option>
            <option value="online">Online</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(n => <Skeleton key={n} className="h-72 w-full rounded-[2.5rem]" />)}
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-slate-100 shadow-sm">
          <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
            <User size={32} className="text-slate-300" />
          </div>
          <h3 className="text-xl font-black text-slate-700">No students found</h3>
          <p className="text-sm font-medium text-slate-400 mt-1">Adjust your search or branch filters.</p>
        </div>
      ) : (
        <div className="grid gap-6 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {filteredStudents.map(student => {
            const attPct = student.vital_attendance_pct ?? 0;
            const isLowAttendance = attPct < 75;
            
            return (
              <article key={student.id} className="relative flex flex-col bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:border-blue-200 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                
                {/* 1. Header (Identity) */}
                <div className="flex items-start gap-4 mb-6">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-200 border-2 border-white shadow-md text-lg font-black text-slate-600">
                    {getInitials(student.full_name)}
                  </div>
                  <div className="min-w-0 flex-1 pt-1">
                    <h2 className="truncate text-lg sm:text-xl font-black text-slate-900 leading-tight">
                      {student.full_name}
                    </h2>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="bg-slate-100 text-slate-500 text-[9px] sm:text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
                        {student.branch ?? "No Branch"}
                      </span>
                      {student.status === "dropped" && (
                        <span className="bg-red-100 text-red-600 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
                          Dropped
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Vital Signs Section */}
                <div className="flex-1 space-y-5 bg-slate-50/50 rounded-2xl p-4 border border-slate-100/50">
                  
                  {/* Attendance Bar */}
                  <div>
                    <div className="flex justify-between items-end mb-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Monthly Attendance</span>
                      <span className={`text-sm font-black ${isLowAttendance ? 'text-red-500' : 'text-emerald-500'}`}>
                        {attPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/50">
                      <div 
                        className={`h-full rounded-full transition-all duration-1000 ${isLowAttendance ? 'bg-gradient-to-r from-orange-400 to-red-500' : 'bg-gradient-to-r from-teal-400 to-emerald-400'}`} 
                        style={{ width: `${Math.max(0, Math.min(100, attPct))}%` }} 
                      />
                    </div>
                  </div>

                  {/* Proactive Alerts Row */}
                  <div className="flex flex-wrap gap-2">
                    {student.vital_pending_fee && (
                      <div className="flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/60 px-3 py-1.5 text-xs font-bold text-amber-700 shadow-sm">
                        <AlertCircle size={14} className="text-amber-500" />
                        Pending Fee
                      </div>
                    )}
                    {isLowAttendance && student.status !== "dropped" && (
                      <div className="flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200/60 px-3 py-1.5 text-xs font-bold text-red-700 shadow-sm">
                        <TrendingDown size={14} className="text-red-500" />
                        Falling Behind
                      </div>
                    )}
                    {!student.vital_pending_fee && !isLowAttendance && student.status !== "dropped" && (
                      <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 px-3 py-1.5 text-xs font-bold text-emerald-700 shadow-sm">
                        <CheckCircle2 size={14} className="text-emerald-500" />
                        On Track
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Actions Footer */}
                <div className="mt-6 flex items-center gap-3">
                  <a 
                    href={`tel:${student.phone}`} 
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-blue-600 border border-slate-200 transition-colors shadow-sm"
                    title="Call Student"
                  >
                    <Phone size={18} />
                  </a>
                  
                  <Link 
                    to={`/admin/students/${student.id}`} 
                    className="flex-1 flex items-center justify-center gap-2 h-12 bg-slate-900 hover:bg-blue-600 text-white rounded-xl text-sm font-bold transition-all shadow-md hover:shadow-blue-600/20"
                  >
                    View Profile <ChevronRight size={16} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}