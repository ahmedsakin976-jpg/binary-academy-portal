import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, UserPlus, ShieldAlert } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Skeleton } from "@/components/design-system";
import { supabase } from "@/lib/supabase";

type Branch = "muktarpara" | "satpai" | "online";

export default function AdminStudentCreate() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  
  // State for all fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [school, setSchool] = useState("");
  const [sscYear, setSscYear] = useState("2026");
  const [branch, setBranch] = useState<Branch | "">("");
  const [address, setAddress] = useState("");
  
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (authLoading) return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <Skeleton className="h-12 w-48 rounded-xl" />
      <Skeleton className="h-[600px] w-full rounded-[2.5rem]" />
    </main>
  );
  
  if (!user || !profile) return <Navigate to="/" replace/>;
  if (profile.role !== "admin") return <Navigate to={`/${profile.role}`} replace/>;

  const createStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    const fullName = name.trim();
    const studentPhone = phone.trim();
    
    if (!fullName || !studentPhone || !branch) {
      setError("Student name, phone number, and preferred branch are required.");
      return;
    }
    
    setSaving(true);
    setError("");
    
    // Ensure your 'students' table has these columns!
    const payload = { 
      full_name: fullName, 
      phone: studentPhone, 
      branch, 
      status: "active",
      guardian_name: guardianName.trim() || null,
      guardian_phone: guardianPhone.trim() || null,
      school: school.trim() || null,
      ssc_year: sscYear.trim() || null,
      address: address.trim() || null
    };

    const { data, error: insertError } = await supabase
      .from("students")
      .insert(payload)
      .select("id")
      .single();
      
    if (insertError || !data?.id) {
      setError(insertError?.message ?? "Could not create this student.");
      setSaving(false);
      return;
    }
    
    navigate(`/admin/students/${data.id}`, { replace: true });
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:px-8 md:py-10 min-h-screen bg-slate-50/50 pb-24">
      
      {/* Navigation Header */}
      <div className="flex items-center justify-between mb-2">
        <Link to="/admin/students" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-blue-600 transition-colors shadow-sm">
          <ArrowLeft size={18} strokeWidth={2.5}/> Back to Directory
        </Link>
      </div>
      
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Add a Student</h1>
        <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest">Create a new student profile</p>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-bold text-red-700 shadow-sm animate-in fade-in zoom-in-95 duration-300">
          <ShieldAlert size={20} className="mt-0.5 shrink-0 text-red-500"/>
          <span>{error}</span>
        </div>
      )}

      {/* Main Form Card */}
      <article className="bg-white rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 p-6 sm:p-10">
        <form onSubmit={createStudent} className="space-y-8">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
            
            {/* Row 1: Student Identity */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Student name <span className="text-red-500">*</span></label>
              <input 
                required 
                maxLength={120} 
                value={name} 
                onChange={e => setName(e.target.value)} 
                placeholder="e.g. Rahim Uddin / রহিম উদ্দিন" 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-400 placeholder:font-medium"
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Student phone <span className="text-red-500">*</span></label>
              <input 
                required 
                type="tel" 
                maxLength={30} 
                value={phone} 
                onChange={e => setPhone(e.target.value)} 
                placeholder="01XXXXXXXXX" 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-400 placeholder:font-medium tracking-wide"
              />
              <p className="text-[10px] font-bold text-slate-400">11 digits starting with 01</p>
            </div>

            {/* Row 2: Guardian Info */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Guardian name</label>
              <input 
                maxLength={120} 
                value={guardianName} 
                onChange={e => setGuardianName(e.target.value)} 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Guardian phone</label>
              <input 
                type="tel" 
                maxLength={30} 
                value={guardianPhone} 
                onChange={e => setGuardianPhone(e.target.value)} 
                placeholder="01XXXXXXXXX" 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-400 placeholder:font-medium tracking-wide"
              />
              <p className="text-[10px] font-bold text-slate-400">11 digits starting with 01</p>
            </div>

            {/* Row 3: Academic Info */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">School or college</label>
              <input 
                maxLength={150} 
                value={school} 
                onChange={e => setSchool(e.target.value)} 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">SSC year</label>
              <input 
                type="text" 
                maxLength={4} 
                value={sscYear} 
                onChange={e => setSscYear(e.target.value)} 
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>

            {/* Row 4: Preferences (Full Width now that plan is gone) */}
            <div className="space-y-2 sm:col-span-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Preferred branch <span className="text-red-500">*</span></label>
              <select 
                required 
                value={branch} 
                onChange={e => setBranch(e.target.value as Branch | "")}
                className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all cursor-pointer appearance-none"
                style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: `right 0.5rem center`, backgroundRepeat: `no-repeat`, backgroundSize: `1.5em 1.5em` }}
              >
                <option value="" disabled hidden>Select branch</option>
                <option value="muktarpara">Muktarpara</option>
                <option value="satpai">Satpai</option>
                <option value="online">Online</option>
              </select>
            </div>

            {/* Row 5: Address (Full Width) */}
            <div className="space-y-2 sm:col-span-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-700">Address</label>
              <textarea 
                rows={3}
                value={address} 
                onChange={e => setAddress(e.target.value)} 
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-y"
              />
            </div>
            
          </div>

          {/* Action Footer */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-8 border-t border-slate-100">
            <button 
              type="button" 
              disabled={saving} 
              onClick={() => navigate("/admin/students")}
              className="w-full sm:w-auto h-12 px-8 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 shadow-sm"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={saving} 
              className="w-full sm:w-auto flex items-center justify-center gap-2 h-12 px-8 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-all shadow-md disabled:opacity-50 disabled:shadow-none"
            >
              <UserPlus size={18} strokeWidth={2.5}/>
              {saving ? "Adding..." : "Add Student"}
            </button>
          </div>
          
        </form>
      </article>
      
    </main>
  );
}