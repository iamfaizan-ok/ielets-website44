"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, FileText, Loader2, ShieldCheck, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";

export interface CompletedAdmissionPayload {
  admission_token: string;
  email: string;
  full_name: string;
  preferred_shift: "Morning" | "Afternoon" | "Evening";
}

interface ShiftCheckState {
  shift: "Morning" | "Afternoon" | "Evening";
  loading: boolean;
  valid?: boolean;
  status?: string;
  message?: string;
}

const INPUT_CLS =
  "mt-1 w-full rounded-xl border border-border bg-cream/60 px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none";

const LABEL_CLS = "block text-xs font-semibold text-ink";

export function AdmissionFormModal({
  open,
  initialEmail,
  onClose,
  onCompleted,
}: {
  open: boolean;
  initialEmail: string;
  onClose: () => void;
  onCompleted: (payload: CompletedAdmissionPayload) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);

  // 1. Student Details
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female">("Male");
  const [cnicOrPassport, setCnicOrPassport] = useState("");
  const [mobileWhatsapp, setMobileWhatsapp] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [occupation, setOccupation] = useState("");
  const [currentAddress, setCurrentAddress] = useState("");

  // 2. Course & Shift Details
  const [course, setCourse] = useState<"IELTS" | "PTE" | "ENGLISH LANGUAGE">("IELTS");
  const [preferredShift, setPreferredShift] = useState<"Morning" | "Afternoon" | "Evening">("Morning");
  const [preferredTiming, setPreferredTiming] = useState("9:00 AM - 11:00 AM");
  const [admissionDate, setAdmissionDate] = useState(today);
  const [studyDestination, setStudyDestination] = useState("");
  const [purpose, setPurpose] = useState<"Study" | "Work" | "Immigration">("Study");
  const [targetBand, setTargetBand] = useState("7.0");
  const [shiftCheck, setShiftCheck] = useState<ShiftCheckState>({
    shift: "Morning",
    loading: false,
  });

  // 3. Parent Details
  const [parentName, setParentName] = useState("");
  const [parentRelationship, setParentRelationship] = useState("");
  const [parentContact, setParentContact] = useState("");
  const [parentOccupation, setParentOccupation] = useState("");
  const [parentAddress, setParentAddress] = useState("");

  // 4. Educational Background
  const [lastQualification, setLastQualification] = useState("");
  const [schoolCollege, setSchoolCollege] = useState("");
  const [currentlyStudyingWorking, setCurrentlyStudyingWorking] = useState("");
  const [takenBefore, setTakenBefore] = useState<"Yes" | "No">("No");
  const [previousTestType, setPreviousTestType] = useState<"IELTS" | "PTE">("IELTS");
  const [previousScore, setPreviousScore] = useState("");

  // Declaration
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [studentSignature, setStudentSignature] = useState("");
  const [declarationDate, setDeclarationDate] = useState(today);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && initialEmail && !email) {
      setEmail(initialEmail);
    }
  }, [open, initialEmail, email]);

  useEffect(() => {
    if (!open) return;
    void verifyShift("Morning");
  }, [open]);

  async function verifyShift(shift: "Morning" | "Afternoon" | "Evening") {
    setPreferredShift(shift);
    setShiftCheck({ shift, loading: true });
    try {
      const res = await apiFetch<{
        valid: boolean;
        shift: "Morning" | "Afternoon" | "Evening";
        available: boolean;
        status: string;
        message: string;
      }>(`/accounts/shift-availability/?shift=${encodeURIComponent(shift)}`, {
        auth: false,
      });
      setShiftCheck({
        shift,
        loading: false,
        valid: res.valid && res.available,
        status: res.status,
        message: res.message,
      });
    } catch (err) {
      setShiftCheck({
        shift,
        loading: false,
        valid: false,
        status: "Unavailable",
        message: err instanceof ApiError ? err.message : "Could not verify shift.",
      });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!declarationAccepted) {
      setError("Please confirm the Student Declaration checkbox.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<CompletedAdmissionPayload>("/accounts/admission-form/", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          full_name: fullName.trim(),
          date_of_birth: dob,
          gender,
          cnic_or_passport: cnicOrPassport.trim(),
          mobile_whatsapp: mobileWhatsapp.trim(),
          email: email.trim().toLowerCase(),
          occupation: occupation.trim(),
          current_address: currentAddress.trim(),
          course,
          preferred_shift: preferredShift,
          preferred_class_timing: preferredTiming.trim(),
          admission_date: admissionDate,
          study_destination: studyDestination.trim(),
          purpose,
          target_band: targetBand.trim(),
          parent_name: parentName.trim(),
          parent_relationship: parentRelationship.trim(),
          parent_contact: parentContact.trim(),
          parent_occupation: parentOccupation.trim(),
          parent_address: parentAddress.trim(),
          last_qualification: lastQualification.trim(),
          school_college: schoolCollege.trim(),
          currently_studying_working: currentlyStudyingWorking.trim(),
          ielts_pte_taken_before: takenBefore === "Yes",
          previous_test_type: takenBefore === "Yes" ? previousTestType : "",
          previous_score: takenBefore === "Yes" ? previousScore.trim() : "",
          declaration_accepted: declarationAccepted,
          student_signature: studentSignature.trim(),
          declaration_date: declarationDate,
        }),
      });
      onCompleted(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Please check all required Admission Form fields."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Prime IELTS College Digital Admission Form"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-3 sm:p-5 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-forest px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5" />
            <div>
              <h2 className="font-serif text-lg font-bold leading-tight">
                Digital Admission Form
              </h2>
              <p className="text-[11px] text-white/80">
                Complete all student sections below to unlock Sign Up
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admission Form"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              {error}
            </div>
          )}

          {/* 1. Student Details */}
          <fieldset className="rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4 space-y-3">
            <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              1. Student Details
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Date of Birth *</label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Gender *</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "Male" | "Female")}
                  className={INPUT_CLS}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>CNIC / Passport No. *</label>
                <input
                  type="text"
                  required
                  value={cnicOrPassport}
                  onChange={(e) => setCnicOrPassport(e.target.value)}
                  placeholder="e.g. 35202-1234567-1"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Mobile / WhatsApp *</label>
                <input
                  type="text"
                  required
                  value={mobileWhatsapp}
                  onChange={(e) => setMobileWhatsapp(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Occupation *</label>
                <input
                  type="text"
                  required
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="Student / Job title"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Current Address *</label>
                <input
                  type="text"
                  required
                  value={currentAddress}
                  onChange={(e) => setCurrentAddress(e.target.value)}
                  placeholder="House, Street, City"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </fieldset>

          {/* 2. Course & Shift Details */}
          <fieldset className="rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4 space-y-3">
            <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              2. Course &amp; Shift Details
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Course *</label>
                <select
                  value={course}
                  onChange={(e) =>
                    setCourse(e.target.value as "IELTS" | "PTE" | "ENGLISH LANGUAGE")
                  }
                  className={INPUT_CLS}
                >
                  <option value="IELTS">IELTS</option>
                  <option value="PTE">PTE</option>
                  <option value="ENGLISH LANGUAGE">ENGLISH LANGUAGE</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Preferred Class Timing *</label>
                <input
                  type="text"
                  required
                  value={preferredTiming}
                  onChange={(e) => setPreferredTiming(e.target.value)}
                  placeholder="e.g. 9:00 AM - 11:00 AM"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Preferred Shift *</label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {(["Morning", "Afternoon", "Evening"] as const).map((shift) => {
                  const active = preferredShift === shift;
                  return (
                    <button
                      key={shift}
                      type="button"
                      onClick={() => void verifyShift(shift)}
                      aria-pressed={active}
                      className={`rounded-full border px-4 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? "border-forest bg-forest text-white"
                          : "border-border bg-surface text-ink hover:border-forest/40"
                      }`}
                    >
                      {shift}
                    </button>
                  );
                })}

                <span
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    shiftCheck.loading
                      ? "bg-slate-100 text-slate-600"
                      : shiftCheck.valid
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  {shiftCheck.loading ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Checking {shiftCheck.shift}...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {shiftCheck.status || "Verified"}: {shiftCheck.message || `${preferredShift} selected`}
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={LABEL_CLS}>Admission Date *</label>
                <input
                  type="date"
                  required
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Study Destination *</label>
                <input
                  type="text"
                  required
                  value={studyDestination}
                  onChange={(e) => setStudyDestination(e.target.value)}
                  placeholder="UK / Canada / Australia"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Purpose *</label>
                <select
                  value={purpose}
                  onChange={(e) =>
                    setPurpose(e.target.value as "Study" | "Work" | "Immigration")
                  }
                  className={INPUT_CLS}
                >
                  <option value="Study">Study</option>
                  <option value="Work">Work</option>
                  <option value="Immigration">Immigration</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Target IELTS Band *</label>
                <input
                  type="text"
                  required
                  value={targetBand}
                  onChange={(e) => setTargetBand(e.target.value)}
                  placeholder="e.g. 7.0"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </fieldset>

          {/* 3. Parent Details */}
          <fieldset className="rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4 space-y-3">
            <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              3. Parent Details
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Parent / Husband Name *</label>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Relationship *</label>
                <input
                  type="text"
                  required
                  value={parentRelationship}
                  onChange={(e) => setParentRelationship(e.target.value)}
                  placeholder="Father / Husband / Guardian"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Contact Number *</label>
                <input
                  type="text"
                  required
                  value={parentContact}
                  onChange={(e) => setParentContact(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Occupation *</label>
                <input
                  type="text"
                  required
                  value={parentOccupation}
                  onChange={(e) => setParentOccupation(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>Address (if different)</label>
                <input
                  type="text"
                  value={parentAddress}
                  onChange={(e) => setParentAddress(e.target.value)}
                  placeholder="Optional if same as student address"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </fieldset>

          {/* 4. Educational Background */}
          <fieldset className="rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4 space-y-3">
            <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              4. Educational Background
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLS}>Last Qualification *</label>
                <input
                  type="text"
                  required
                  value={lastQualification}
                  onChange={(e) => setLastQualification(e.target.value)}
                  placeholder="FSC / BS / BA"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>School / College *</label>
                <input
                  type="text"
                  required
                  value={schoolCollege}
                  onChange={(e) => setSchoolCollege(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Currently Studying / Working *</label>
                <input
                  type="text"
                  required
                  value={currentlyStudyingWorking}
                  onChange={(e) => setCurrentlyStudyingWorking(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 items-end">
              <div>
                <label className={LABEL_CLS}>IELTS / PTE taken before? *</label>
                <select
                  value={takenBefore}
                  onChange={(e) => setTakenBefore(e.target.value as "Yes" | "No")}
                  className={INPUT_CLS}
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              {takenBefore === "Yes" && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Test Taken *</label>
                    <select
                      value={previousTestType}
                      onChange={(e) => setPreviousTestType(e.target.value as "IELTS" | "PTE")}
                      className={INPUT_CLS}
                    >
                      <option value="IELTS">IELTS</option>
                      <option value="PTE">PTE</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Previous Score *</label>
                    <input
                      type="text"
                      required
                      value={previousScore}
                      onChange={(e) => setPreviousScore(e.target.value)}
                      placeholder="e.g. 6.0"
                      className={INPUT_CLS}
                    />
                  </div>
                </>
              )}
            </div>
          </fieldset>

          {/* Student Declaration */}
          <fieldset className="rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4 space-y-3">
            <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              Student Declaration
            </legend>
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={declarationAccepted}
                onChange={(e) => setDeclarationAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-forest focus:ring-forest"
              />
              <span>
                I confirm that all information provided in this Admission Form is true and
                accurate, and I agree to abide by the rules and attendance policy of Prime
                IELTS College.
              </span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Student Signature (Type Full Name) *</label>
                <input
                  type="text"
                  required
                  value={studentSignature}
                  onChange={(e) => setStudentSignature(e.target.value)}
                  placeholder="Type your full name"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Date *</label>
                <input
                  type="date"
                  required
                  value={declarationDate}
                  onChange={(e) => setDeclarationDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-cream"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !shiftCheck.valid}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-forest-dark disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Submitting..." : "Submit Admission Form"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
