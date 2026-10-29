'use client';

import React, { useState } from 'react';
import { submitMeasurementAction } from '@/actions/portal';

interface MeasurementModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultHeight?: number | null;
  onSuccess?: () => void;
}

export function MeasurementModal({
  isOpen,
  onClose,
  defaultHeight = 172,
  onSuccess,
}: MeasurementModalProps) {
  const [weight, setWeight] = useState<string>('');
  const [height, setHeight] = useState<string>(defaultHeight ? String(defaultHeight) : '172');
  const [upperWaist, setUpperWaist] = useState<string>('');
  const [lowerWaist, setLowerWaist] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Compute live BMI and WHtR directly during render
  const w = parseFloat(weight);
  const h = parseFloat(height);
  const uw = parseFloat(upperWaist);
  const lw = parseFloat(lowerWaist);

  let showLivePreview = false;
  let bmiVal = '--';
  let bmiClass = {
    text: '--',
    color: '#64748b',
    bg: '#f1f5f9',
    icon: '',
  };
  let whtrVal = '--';

  if (!isNaN(w) && !isNaN(h) && w > 20 && h > 80) {
    showLivePreview = true;
    const hMeters = h / 100;
    const computedBmi = Math.round((w / (hMeters * hMeters)) * 100) / 100;
    bmiVal = computedBmi.toFixed(2);

    if (computedBmi < 18.5) {
      bmiClass = { text: 'نحافة', color: '#0369a1', bg: '#e0f2fe', icon: 'ℹ️' };
    } else if (computedBmi < 25) {
      bmiClass = { text: 'وزن مثالي وطبيعي', color: '#15803d', bg: '#dcfce7', icon: '✓' };
    } else if (computedBmi < 30) {
      bmiClass = { text: 'زيادة وزن', color: '#b45309', bg: '#fef3c7', icon: '⚠️' };
    } else if (computedBmi < 35) {
      bmiClass = { text: 'سمنة (درجة أولى)', color: '#c2410c', bg: '#ffedd5', icon: '⚠️' };
    } else if (computedBmi < 40) {
      bmiClass = { text: 'سمنة (درجة ثانية)', color: '#b91c1c', bg: '#fee2e2', icon: '🚨' };
    } else {
      bmiClass = { text: 'سمنة مفرطة (درجة ثالثة)', color: '#991b1b', bg: '#fee2e2', icon: '🚨' };
    }
  }

  const waistToUse = !isNaN(uw) ? uw : !isNaN(lw) ? lw : NaN;
  if (!isNaN(waistToUse) && !isNaN(h) && h > 80) {
    showLivePreview = true;
    const ratio = Math.round((waistToUse / h) * 100) / 100;
    whtrVal = ratio.toFixed(2);
  }

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('weight', weight);
      if (height) formData.append('height', height);
      if (upperWaist) formData.append('upperWaist', upperWaist);
      if (lowerWaist) formData.append('lowerWaist', lowerWaist);
      if (notes) formData.append('notes', notes);

      const res = await submitMeasurementAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'حدث خطأ أثناء حفظ القياسات.');
      } else {
        setSuccessMsg('✓ تم تسجيل وحفظ قياساتك بنجاح في ملفك الطبي بالعيادة!');
        setTimeout(() => {
          onClose();
          if (onSuccess) onSuccess();
          else window.location.reload();
        }, 800);
      }
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالعيادة. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="measurementModal"
      className="gh-portal-modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="gh-portal-modal-card" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="modal-header">
          <h3 className="modal-title" data-ns-i18n="modal_measurements_title">
            تحديث القياسات الأسبوعية
          </h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        {/* Feedback Banners */}
        {errorMsg && (
          <div className="ns-auth-alert is-error" style={{ display: 'block', margin: '0 0 1rem 0' }}>
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="ns-auth-alert is-success" style={{ display: 'block', margin: '0 0 1rem 0' }}>
            {successMsg}
          </div>
        )}

        {/* Form */}
        <form className="modal-form" id="portalMeasurementForm" onSubmit={handleSubmit}>
          
          <div className="modal-grid-row">
            <div className="form-group">
              <label data-ns-i18n="modal_label_weight">الوزن الحالي (كجم):</label>
              <input
                type="number"
                step="0.1"
                required
                placeholder="مثال: 73.8"
                data-ns-i18n="modal_ph_weight"
                className="gh-portal-input"
                id="modalInputWeight"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label data-ns-i18n="modal_label_height">الطول (سم):</label>
              <input
                type="number"
                step="0.5"
                placeholder="مثال: 172"
                data-ns-i18n="modal_ph_height"
                className="gh-portal-input"
                id="modalInputHeight"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-grid-row">
            <div className="form-group">
              <label data-ns-i18n="modal_label_upper_waist">محيط الخصر العلوي (سم):</label>
              <input
                type="number"
                step="0.5"
                placeholder="أضيق نقطة بالبطن"
                data-ns-i18n="modal_ph_upper_waist"
                className="gh-portal-input"
                id="modalInputUpperWaist"
                value={upperWaist}
                onChange={(e) => setUpperWaist(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label data-ns-i18n="modal_label_lower_waist">محيط الخصر السفلي (سم):</label>
              <input
                type="number"
                step="0.5"
                placeholder="عند مستوى السرة"
                data-ns-i18n="modal_ph_lower_waist"
                className="gh-portal-input"
                id="modalInputLowerWaist"
                value={lowerWaist}
                onChange={(e) => setLowerWaist(e.target.value)}
              />
            </div>
          </div>

          {/* Dynamic Real-Time Clinical Formula Computation Preview */}
          {showLivePreview && (
            <div id="modalLiveMetricsPreview" className="modal-live-preview-box" style={{ display: 'block' }}>
              <div className="modal-preview-grid">
                <div className="modal-preview-item">
                  <strong className="modal-preview-label" data-ns-i18n="modal_preview_bmi">مؤشر الكتلة (BMI):</strong>
                  <span id="modalLiveBmiVal" className="modal-preview-val">{bmiVal}</span>
                  <span
                    id="modalLiveBmiClass"
                    className="modal-preview-badge"
                    style={{
                      background: bmiClass.bg,
                      color: bmiClass.color,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontWeight: 800,
                      fontSize: '1.2rem',
                    }}
                  >
                    {bmiClass.icon} {bmiClass.text}
                  </span>
                </div>
                <div className="modal-preview-item">
                  <strong className="modal-preview-label" data-ns-i18n="modal_preview_whtr">الخصر للطول:</strong>
                  <span id="modalLiveWhtrVal" className="modal-preview-val">{whtrVal}</span>
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label data-ns-i18n="modal_label_notes">ملاحظاتك وشعورك بالالتزام هذا الأسبوع:</label>
            <textarea
              rows={3}
              placeholder="هل شعرت بأي جوع أو إرهاق؟ هل التزمت بالوجبات؟"
              data-ns-i18n="modal_ph_notes"
              className="gh-portal-input"
              id="modalInputNote"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="gh-btn-accent gh-btn-modal-submit w-full"
            id="modalSubmitBtn"
            disabled={loading}
            data-ns-i18n="modal_btn_save"
          >
            {loading ? 'جارٍ الإرسال إلى ملفك الطبي...' : '💾 حفظ وإرسال إلى ملفك الطبي في العيادة'}
          </button>
        </form>

      </div>
    </div>
  );
}
