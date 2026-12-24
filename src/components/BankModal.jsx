import { useEffect, useState } from 'react';
import { Landmark, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatMoney } from '../lib/economy';

export default function BankModal({ profile, onClose, onActionSuccess, notify }) {
  const [bankStatus, setBankStatus] = useState(null);
  const [amount, setAmount] = useState('1000');
  const [busy, setBusy] = useState(false);

  const loadLoan = async () => {
    const { data, error } = await supabase.rpc('get_loan_status');
    if (!error) setBankStatus(data);
  };

  useEffect(() => { loadLoan(); }, [profile.id]);

  const run = async (action) => {
    setBusy(true);
    try {
      const { data, error } = await action();
      if (error) throw error;
      await loadLoan();
      await onActionSuccess?.({ balance: data.new_balance, refreshProfile: true });
      notify(bankStatus?.active_loan ? `Pago aplicado: ${formatMoney(data.paid)}.` : 'Préstamo aprobado y depositado.', 'success');
    } catch (error) {
      notify(error.message || 'No se pudo completar la operación.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const loan = bankStatus?.active_loan;
  const limit = Number(bankStatus?.max_limit || 1000);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div><div className="modal-title"><Landmark size={20} />Banco / Préstamos</div><div className="modal-subtitle">Crédito con interés fijo del 15%. El 30% de tus rentas se destina a la deuda.</div></div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="modal-body">
          {loan ? <>
            <div className="section-box"><div className="section-title">Préstamo activo</div><p>Deuda pendiente: <strong>{formatMoney(loan.remaining_due)}</strong></p><p>Capital original: {formatMoney(loan.principal)} · Total con interés: {formatMoney(loan.total_due)}</p></div>
            <label className="field-label" htmlFor="repay-amount">Abono manual</label>
            <input id="repay-amount" className="input" type="number" min="0.01" step="0.01" max={profile.balance} value={amount} onChange={(event) => setAmount(event.target.value)} />
            <button className="btn btn-emerald" disabled={busy || Number(profile.balance) <= 0} onClick={() => run(() => supabase.rpc('repay_loan', { p_amount: Number(amount) }))}>Pagar con mi saldo ({formatMoney(profile.balance)})</button>
          </> : <>
            <div className="section-box"><div className="section-title">Límite de crédito</div><p>Hasta {formatMoney(limit)} · Saldo actual: {formatMoney(profile.balance)}</p><p>Solo puedes tener un préstamo activo. La deuda reduce tu patrimonio neto.</p></div>
            <label className="field-label" htmlFor="loan-amount">Monto solicitado</label>
            <input id="loan-amount" className="input" type="number" min="1" step="0.01" max={limit} value={amount} onChange={(event) => setAmount(event.target.value)} />
            <p>Recibirás {formatMoney(Number(amount) || 0)} y deberás devolver {formatMoney((Number(amount) || 0) * 1.15)}.</p>
            <button className="btn btn-emerald" disabled={busy || Number(amount) <= 0 || Number(amount) > limit} onClick={() => run(() => supabase.rpc('take_loan', { p_amount: Number(amount) }))}>Solicitar préstamo</button>
          </>}
        </div>
      </div>
    </div>
  );
}

