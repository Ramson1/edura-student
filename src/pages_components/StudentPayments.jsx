"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Script from "next/script";
import { toast } from "react-toastify";
import {
  RiAlertLine,
  RiBankLine,
  RiCheckboxCircleLine,
  RiFileCopyLine,
  RiMoneyDollarCircleLine,
  RiRefreshLine,
  RiSearchLine,
  RiSecurePaymentLine,
  RiTimeLine,
  RiUploadCloud2Line,
  RiWallet3Line,
  RiArrowRightLine,
} from "react-icons/ri";

import { useStudentScope } from "../utils/studentScope";
import { canonClass, todayISO } from "../utils/studentData";
import {
  buildFeeSchedule,
  fetchFeeTables,
  fetchPaymentRequests,
  fetchStudentPayments,
  matchesPaymentFilters,
  money,
  paymentMatchesFee,
  shortDate,
} from "../utils/paymentData";
import { supabase } from "../utils/supabaseClient";
import { PageHeader, LoadingBlock, EmptyState, Pill } from "../components/StudentUI";
import "../styles/StudentPayments.css";

const FLUTTERWAVE_PUBLIC_KEY = process.env.NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY || "";
const flutterwaveConfigured = FLUTTERWAVE_PUBLIC_KEY.startsWith("FLWPUBK");

const statusTone = {
  paid: "green",
  approved: "green",
  pending: "amber",
  rejected: "red",
  submitted: "brand",
};

const termOptions = ["1st Term", "2nd Term", "3rd Term"];

function unique(values) {
  return [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))].sort();
}

function copyText(value, label) {
  if (!value) {
    toast.warn(`${label} is not available yet.`);
    return;
  }
  const write = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied.`);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        toast.success(`${label} copied.`);
      } catch {
        toast.error(`Could not copy ${label.toLowerCase()}.`);
      } finally {
        textarea.remove();
      }
    }
  };
  write();
}

export default function StudentPayments() {
  const { student, settings } = useStudentScope();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [classFees, setClassFees] = useState([]);
  const [nextTermFees, setNextTermFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState({});
  const [method, setMethod] = useState("online");
  const [email, setEmail] = useState(student?.email || "");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [flutterReady, setFlutterReady] = useState(false);
  const [filters, setFilters] = useState(() => ({
    session: settings?.session || "all",
    term: settings?.term || "all",
    from: "",
    to: "",
    query: "",
  }));
  const proofInputRef = useRef(null);

  const loadData = useCallback(async ({ quiet = false } = {}) => {
    if (!student) return;
    if (!quiet) setLoading(true);
    setError("");
    try {
      const [feeTables, paymentRows, requestRows] = await Promise.all([
        fetchFeeTables(),
        fetchStudentPayments(student),
        fetchPaymentRequests(student),
      ]);
      setClassFees(feeTables.classFees);
      setNextTermFees(feeTables.nextTermFees);
      setPayments(paymentRows);
      setRequests(requestRows);
    } catch (err) {
      console.error(err);
      setError("Payments could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [student]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setEmail(student?.email || "");
  }, [student?.email]);

  const feeSchedule = useMemo(
    () => buildFeeSchedule(student, classFees, nextTermFees),
    [student, classFees, nextTermFees]
  );

  const currentPeriodPayments = useMemo(() => {
    const session = settings?.session || "";
    const term = settings?.term || "";
    return payments.filter((payment) => {
      const sessionOk = !session || !payment.__session || payment.__session === session;
      const termOk = !term || !payment.currentterm || payment.currentterm === term;
      return sessionOk && termOk;
    });
  }, [payments, settings?.session, settings?.term]);

  const pendingRequests = useMemo(
    () => requests.filter((request) => request.status === "pending"),
    [requests]
  );

  const feeRows = useMemo(() => {
    return feeSchedule.map((fee) => {
      const paid = currentPeriodPayments
        .filter((payment) => paymentMatchesFee(payment, fee))
        .reduce((sum, payment) => sum + Number(payment.amountpaid || 0), 0);
      const pending = pendingRequests
        .reduce((sum, request) => {
          const items = Array.isArray(request.items) ? request.items : [];
          const matched = items
            .filter((item) => item.id === fee.id || item.label === fee.label)
            .reduce((itemSum, item) => itemSum + Number(item.amount || 0), 0);
          return sum + matched;
        }, 0);
      const balance = Math.max(0, Number(fee.amount || 0) - paid);
      return { ...fee, paid, pending, balance };
    });
  }, [feeSchedule, currentPeriodPayments, pendingRequests]);

  const selectedFees = useMemo(
    () => feeRows.filter((fee) => selected[fee.id] && fee.balance > 0),
    [feeRows, selected]
  );

  const selectedTotal = selectedFees.reduce((sum, fee) => sum + Number(fee.balance || 0), 0);
  const totalFees = feeRows.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const totalPaid = feeRows.reduce((sum, fee) => sum + Number(fee.paid || 0), 0);
  const totalBalance = feeRows.reduce((sum, fee) => sum + Number(fee.balance || 0), 0);

  const sessionChoices = useMemo(() => unique([
    settings?.session,
    ...payments.map((payment) => payment.__session),
    ...requests.map((request) => request.session),
  ]), [settings?.session, payments, requests]);

  const termChoices = useMemo(() => unique([
    settings?.term,
    ...payments.map((payment) => payment.currentterm),
    ...requests.map((request) => request.term),
    ...termOptions,
  ]), [settings?.term, payments, requests]);

  const historyRows = useMemo(() => {
    const merged = [
      ...payments.map((payment) => ({
        ...payment,
        status: payment.status || "paid",
        displayDescription: payment.description || "Payment",
        displayTerm: payment.currentterm || "",
        displaySession: payment.__session || "",
        displayMethod: payment.paymentmethod || "payment",
        displayDate: payment.__date,
        displayReference: payment.invoice || payment.transactionid || "",
      })),
      ...requests.filter((request) => request.status !== "approved").map((request) => ({
        ...request,
        status: request.status,
        displayDescription: request.description || "Transfer request",
        displayTerm: request.term || "",
        displaySession: request.session || "",
        displayMethod: "manual_transfer",
        displayDate: request.created_at,
        displayReference: request.reference || "",
      })),
    ];
    return merged
      .filter((row) => matchesPaymentFilters(
        { ...row, __session: row.displaySession, currentterm: row.displayTerm, __date: row.displayDate, description: row.displayDescription, status: row.status },
        filters
      ))
      .sort((a, b) => new Date(b.displayDate || 0) - new Date(a.displayDate || 0));
  }, [payments, requests, filters]);

  const toggleFee = (fee) => {
    if (!fee.balance) return;
    setSelected((current) => ({ ...current, [fee.id]: !current[fee.id] }));
  };

  const selectAll = () => {
    const next = {};
    feeRows.forEach((fee) => {
      if (fee.balance > 0) next[fee.id] = true;
    });
    setSelected(next);
  };

  const clearSelection = () => setSelected({});

  const resetFilters = () => {
    setFilters({
      session: settings?.session || "all",
      term: settings?.term || "all",
      from: "",
      to: "",
      query: "",
    });
  };

  const registerFlutterwavePayments = useCallback(async (response, fees) => {
    const transactionId = String(response?.transaction_id || response?.tx_ref || "");
    if (!transactionId) throw new Error("Flutterwave did not return a transaction reference.");
    const invoice = `FLW-${Date.now()}`;
    const { data: existing, error: existingError } = await supabase
      .from("edura_paymentsinfo")
      .select("id")
      .eq("transactionid", transactionId)
      .limit(1);
    if (existingError) throw existingError;
    if ((existing || []).length) {
      toast.info("This Flutterwave payment was already recorded.");
      return;
    }
    const rows = fees.map((fee) => ({
      description: fee.label,
      currentterm: settings?.term || "",
      name: student.name,
      class: canonClass(student.class),
      sex: student.sex || "",
      invoiceno: invoice,
      date: todayISO(),
      amountpaid: fee.balance,
      paymentdescription: "Flutterwave online payment",
      user_id: String(student.id),
      transactionid: transactionId,
      paymentmethod: "flutterwave",
      status: "paid",
      studentid: String(student.id),
      session: settings?.session || "",
    }));
    const { error: insertError } = await supabase.from("edura_paymentsinfo").insert(rows);
    if (insertError) throw insertError;
    try {
      await supabase.rpc("edura_inventory_sync_payments");
    } catch {
      /* inventory migration may not be applied yet */
    }
  }, [settings?.session, settings?.term, student]);

  const payOnline = () => {
    if (!flutterwaveConfigured) {
      toast.error("Online card payment is not configured yet. Please use bank transfer or contact the school office.");
      return;
    }
    if (!flutterReady || typeof window === "undefined" || !window.FlutterwaveCheckout) {
      toast.info("The secure payment window is still loading. Try again in a moment.");
      return;
    }
    if (selectedFees.length === 0) {
      toast.warn("Select at least one outstanding fee to pay.");
      return;
    }
    if (!email.trim()) {
      toast.warn("Enter the parent email address for the payment receipt.");
      return;
    }
    const txRef = `EDURA-${student.id}-${Date.now()}`;
    window.FlutterwaveCheckout({
      public_key: FLUTTERWAVE_PUBLIC_KEY,
      tx_ref: txRef,
      amount: selectedTotal,
      currency: "NGN",
      payment_options: "card,banktransfer,ussd",
      customer: {
        email: email.trim(),
        name: student.name,
        phonenumber: student.parentcontact || "",
      },
      customizations: {
        title: "EDURA School Payments",
        description: selectedFees.map((fee) => fee.label).join(", ").slice(0, 120),
        logo: `${window.location.origin}/logo.jpg`,
      },
      callback: async (response) => {
        if (String(response?.status || "").toLowerCase() !== "successful") {
          toast.error("Flutterwave did not confirm this payment as successful.");
          return;
        }
        setSubmitting(true);
        try {
          await registerFlutterwavePayments(response, selectedFees);
          toast.success("Payment successful and recorded on your child's account.");
          setSelected({});
          await loadData({ quiet: true });
        } catch (err) {
          console.error(err);
          toast.error(err.message || "Payment succeeded but could not be recorded. Please contact the school office with your transaction reference.");
        } finally {
          setSubmitting(false);
        }
      },
      onclose: () => {
        toast.info("Payment window closed. No payment was recorded.");
      },
    });
  };

  const uploadProof = async () => {
    if (!proofFile) return "";
    const safeName = String(proofFile.name || "receipt").replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `payment-proofs/${student.id}/${Date.now()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from("edura_cbt").upload(path, proofFile, { upsert: false });
    if (uploadError) throw uploadError;
    const { data } = supabase.storage.from("edura_cbt").getPublicUrl(path);
    return data?.publicUrl || "";
  };

  const submitTransfer = async (event) => {
    event.preventDefault();
    if (selectedFees.length === 0) {
      toast.warn("Select at least one outstanding fee to pay.");
      return;
    }
    if (!reference.trim()) {
      toast.warn("Enter the bank transfer reference or narration.");
      return;
    }
    setSubmitting(true);
    try {
      const proofUrl = await uploadProof();
      const description = selectedFees.map((fee) => fee.label).join(", ");
      const items = selectedFees.map((fee) => ({
        id: fee.id,
        label: fee.label,
        amount: fee.balance,
      }));
      const { data, error: rpcError } = await supabase.rpc("edura_submit_payment_request", {
        p_student_id: String(student.id),
        p_student_name: student.name,
        p_class: canonClass(student.class),
        p_session: settings?.session || "",
        p_term: settings?.term || "",
        p_description: description,
        p_items: items,
        p_amount: selectedTotal,
        p_reference: reference.trim(),
        p_proof_url: proofUrl,
        p_note: note.trim(),
        p_submitted_by: email.trim() || student.name,
      });
      if (rpcError) throw rpcError;
      if (data && data.ok === false) throw new Error(data.error || "Could not submit the payment request.");
      toast.success("Transfer submitted. The school will confirm it before it is added to your child's payments.");
      setSelected({});
      setReference("");
      setNote("");
      setProofFile(null);
      if (proofInputRef.current) proofInputRef.current.value = "";
      await loadData({ quiet: true });
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Could not submit the transfer request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!settings?.parentPaymentsEnabled) {
    return (
      <div className="sp-page">
        <PageHeader icon={RiWallet3Line} title="Fees & Payments" subtitle="Parent payment access" />
        <EmptyState
          icon={RiAlertLine}
          title="Payments are not available yet"
          text="The school has not enabled parent payments on the portal. Please contact the school office."
        />
      </div>
    );
  }

  return (
    <div className="sp-page">
      <Script
        src="https://checkout.flutterwave.com/v3.js"
        strategy="afterInteractive"
        onLoad={() => setFlutterReady(true)}
        onError={() => setFlutterReady(false)}
      />

      <PageHeader
        icon={RiWallet3Line}
        title="Fees & Payments"
        subtitle={`${canonClass(student.class)} · ${[settings?.session, settings?.term].filter(Boolean).join(" · ")}`}
        actions={
          <button type="button" className="sp-btn ghost sm" onClick={() => loadData()}>
            <RiRefreshLine /> Refresh
          </button>
        }
      />

      {error ? <div className="sp-note">{error}</div> : null}

      {loading ? (
        <LoadingBlock label="Loading fees and payments…" />
      ) : (
        <>
          <section className="sp-pay-summary">
            <div className="sp-pay-stat">
              <span className="sp-pay-stat-icon"><RiWallet3Line /></span>
              <div><span>Total fees</span><strong>{money(totalFees)}</strong><small>Fee schedule for this class</small></div>
            </div>
            <div className="sp-pay-stat">
              <span className="sp-pay-stat-icon green"><RiCheckboxCircleLine /></span>
              <div><span>Paid</span><strong>{money(totalPaid)}</strong><small>Current session and term</small></div>
            </div>
            <div className="sp-pay-stat">
              <span className="sp-pay-stat-icon amber"><RiTimeLine /></span>
              <div><span>Outstanding</span><strong>{money(totalBalance)}</strong><small>Select fees below to pay</small></div>
            </div>
            <div className="sp-pay-stat">
              <span className="sp-pay-stat-icon blue"><RiSecurePaymentLine /></span>
              <div><span>Transfer requests</span><strong>{pendingRequests.length}</strong><small>Awaiting school confirmation</small></div>
            </div>
          </section>

          <div className="sp-pay-layout">
            <section className="sp-card sp-pay-fees">
              <div className="sp-pay-card-head">
                <div>
                  <h2>All fees</h2>
                  <p>Toggle the fees you want to pay. Paid amounts are deducted automatically.</p>
                </div>
                <div className="sp-pay-head-actions">
                  <button type="button" className="sp-btn ghost sm" onClick={selectAll}>Select outstanding</button>
                  <button type="button" className="sp-btn ghost sm" onClick={clearSelection}>Clear</button>
                </div>
              </div>

              {feeRows.length === 0 ? (
                <EmptyState
                  icon={RiWallet3Line}
                  title="No fee sheet published"
                  text="The school has not published a fee sheet for this class yet."
                />
              ) : (
                <div className="sp-pay-fee-list">
                  {feeRows.map((fee) => {
                    const checked = !!selected[fee.id];
                    const fullyPaid = fee.balance <= 0;
                    return (
                      <button
                        key={fee.id}
                        type="button"
                        className={`sp-pay-fee-row${checked ? " selected" : ""}${fullyPaid ? " paid" : ""}`}
                        onClick={() => toggleFee(fee)}
                        disabled={fullyPaid}
                      >
                        <span className={`sp-pay-check${checked ? " on" : ""}`}>
                          {checked ? <RiCheckboxCircleLine /> : null}
                        </span>
                        <span className="sp-pay-fee-copy">
                          <strong>{fee.label}</strong>
                          <small>
                            {fee.paid > 0
                              ? `${money(fee.paid)} paid${fee.balance > 0 ? ` · ${money(fee.balance)} left` : ""}`
                              : "Not paid yet"}
                            {fee.pending > 0 ? ` · ${money(fee.pending)} transfer pending` : ""}
                          </small>
                        </span>
                        <span className="sp-pay-fee-amount">
                          <strong>{money(fee.amount)}</strong>
                          <Pill tone={fullyPaid ? "green" : fee.paid > 0 ? "amber" : "neutral"}>
                            {fullyPaid ? "Paid" : fee.paid > 0 ? "Part paid" : "Due"}
                          </Pill>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="sp-pay-selected">
                <div>
                  <span>Selected</span>
                  <strong>{money(selectedTotal)}</strong>
                  <small>{selectedFees.length} fee{selectedFees.length === 1 ? "" : "s"}</small>
                </div>
                <div className="sp-pay-selected-list">
                  {selectedFees.length ? selectedFees.map((fee) => <span key={fee.id}>{fee.label}</span>) : <span>Choose fees above</span>}
                </div>
              </div>
            </section>

            <section className="sp-card sp-pay-checkout">
              <div className="sp-pay-card-head">
                <div>
                  <h2>Make a payment</h2>
                  <p>Pay online with Flutterwave or transfer to the school account.</p>
                </div>
              </div>

              <div className="sp-pay-methods">
                <button type="button" className={method === "online" ? "active" : ""} onClick={() => setMethod("online")}>
                  <RiSecurePaymentLine /> Pay online
                </button>
                <button type="button" className={method === "transfer" ? "active" : ""} onClick={() => setMethod("transfer")}>
                  <RiBankLine /> Bank transfer
                </button>
              </div>

              {method === "online" ? (
                <div className="sp-pay-method-body">
                  <div className="sp-pay-api-note">
                    {flutterwaveConfigured
                      ? "You will be redirected to Flutterwave's secure checkout. Successful payments are recorded immediately."
                      : "Online card payment is not configured by the school yet. Please use bank transfer below."}
                  </div>
                  <label className="sp-pay-field">
                    <span>Parent email for receipt</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="parent@example.com"
                      autoComplete="email"
                    />
                  </label>
                  <div className="sp-pay-total-row">
                    <span>Total to pay</span>
                    <strong>{money(selectedTotal)}</strong>
                  </div>
                  <button
                    type="button"
                    className="sp-btn primary block"
                    onClick={payOnline}
                    disabled={submitting || selectedFees.length === 0 || !flutterwaveConfigured}
                  >
                    {submitting ? "Processing…" : <>Pay {money(selectedTotal)} with Flutterwave <RiArrowRightLine /></>}
                  </button>
                </div>
              ) : (
                <form className="sp-pay-method-body" onSubmit={submitTransfer}>
                  <div className="sp-bank-card">
                    <div className="sp-bank-head">
                      <span className="sp-bank-icon"><RiBankLine /></span>
                      <div>
                        <strong>{settings.paymentBankName || "School bank account"}</strong>
                        <small>Transfer the exact selected amount</small>
                      </div>
                    </div>
                    <div className="sp-bank-row">
                      <span>Account name</span>
                      <strong>{settings.paymentAccountName || "Not provided"}</strong>
                      <button type="button" onClick={() => copyText(settings.paymentAccountName, "Account name")} title="Copy account name">
                        <RiFileCopyLine />
                      </button>
                    </div>
                    <div className="sp-bank-row">
                      <span>Account number</span>
                      <strong>{settings.paymentAccountNumber || "Not provided"}</strong>
                      <button type="button" onClick={() => copyText(settings.paymentAccountNumber, "Account number")} title="Copy account number">
                        <RiFileCopyLine />
                      </button>
                    </div>
                    {settings.paymentInstructions ? (
                      <p className="sp-bank-note">{settings.paymentInstructions}</p>
                    ) : null}
                  </div>

                  <label className="sp-pay-field">
                    <span>Transfer reference / narration</span>
                    <input
                      value={reference}
                      onChange={(event) => setReference(event.target.value)}
                      placeholder="e.g. Chidera fees 2026/2027"
                    />
                  </label>
                  <label className="sp-pay-field">
                    <span>Proof of transfer (optional)</span>
                    <span className="sp-pay-file">
                      <RiUploadCloud2Line />
                      <span>{proofFile ? proofFile.name : "Attach receipt image or PDF"}</span>
                      <input
                        ref={proofInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(event) => setProofFile(event.target.files?.[0] || null)}
                      />
                    </span>
                  </label>
                  <label className="sp-pay-field">
                    <span>Note to the school (optional)</span>
                    <textarea
                      rows={3}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Anything the office should know about this transfer"
                    />
                  </label>
                  <div className="sp-pay-total-row">
                    <span>Total to transfer</span>
                    <strong>{money(selectedTotal)}</strong>
                  </div>
                  <button type="submit" className="sp-btn primary block" disabled={submitting || selectedFees.length === 0}>
                    {submitting ? "Submitting…" : <>Submit transfer for confirmation <RiArrowRightLine /></>}
                  </button>
                  <p className="sp-pay-small">
                    This is a payment request. The school will confirm the transfer before it appears as a paid fee.
                  </p>
                </form>
              )}
            </section>
          </div>

          <section className="sp-card sp-pay-history">
            <div className="sp-pay-card-head">
              <div>
                <h2>Payment history</h2>
                <p>Showing payments and transfer requests for this child. Defaults to the current session and term.</p>
              </div>
              <button type="button" className="sp-btn ghost sm" onClick={resetFilters}>Current term</button>
            </div>

            <div className="sp-pay-filters">
              <label>
                <span>Session</span>
                <select value={filters.session} onChange={(event) => setFilters({ ...filters, session: event.target.value })}>
                  <option value="all">All sessions</option>
                  {sessionChoices.map((session) => <option key={session} value={session}>{session}</option>)}
                </select>
              </label>
              <label>
                <span>Term</span>
                <select value={filters.term} onChange={(event) => setFilters({ ...filters, term: event.target.value })}>
                  <option value="all">All terms</option>
                  {termChoices.map((term) => <option key={term} value={term}>{term}</option>)}
                </select>
              </label>
              <label>
                <span>From date</span>
                <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
              </label>
              <label>
                <span>To date</span>
                <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
              </label>
              <label className="sp-pay-search">
                <span>Description / title</span>
                <span className="sp-pay-search-input">
                  <RiSearchLine />
                  <input
                    value={filters.query}
                    onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                    placeholder="Search payments…"
                  />
                </span>
              </label>
            </div>

            {historyRows.length === 0 ? (
              <EmptyState
                icon={RiMoneyDollarCircleLine}
                title="No payments found"
                text="No payments or transfer requests match the selected filters."
              />
            ) : (
              <div className="sp-table-wrap">
                <table className="sp-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Session / Term</th>
                      <th className="num">Amount</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRows.map((row) => (
                      <tr key={`${row.__kind}-${row.id}`}>
                        <td>{shortDate(row.displayDate)}</td>
                        <td>
                          <strong>{row.displayDescription}</strong>
                          {row.__kind === "request" && row.note ? <small className="sp-pay-muted">{row.note}</small> : null}
                        </td>
                        <td>{[row.displaySession, row.displayTerm].filter(Boolean).join(" · ") || "—"}</td>
                        <td className="num">{money(row.amountpaid ?? row.amount)}</td>
                        <td>{row.displayMethod === "flutterwave" ? "Flutterwave" : row.displayMethod === "manual_transfer" ? "Bank transfer" : row.displayMethod || "—"}</td>
                        <td><Pill tone={statusTone[row.status] || "neutral"}>{row.status}</Pill></td>
                        <td>{row.displayReference || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="sp-pay-small">
              Payments from the school office and confirmed transfers appear here automatically. Flutterwave payments are recorded immediately after a successful checkout.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
