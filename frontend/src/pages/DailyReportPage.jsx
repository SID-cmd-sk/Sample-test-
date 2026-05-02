// frontend/src/pages/DailyReportPage.jsx
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { activitiesApi } from '../api/index.js';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  Send, Eye, MessageSquare, CheckCircle, AlertTriangle,
  Copy, RefreshCw, Loader2
} from 'lucide-react';

export default function DailyReportPage() {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [date, setDate] = useState(today);
  const [sendResult, setSendResult] = useState(null);

  // Preview report
  const { data: previewData, isLoading: previewLoading, refetch: refetchPreview } = useQuery({
    queryKey: ['daily-preview', date],
    queryFn: () => activitiesApi.getDailyPreview({ date }),
  });
  const preview = previewData?.data?.preview || '';
  const actCount = previewData?.data?.activitiesCount || 0;

  // Send report mutation
  const sendMutation = useMutation({
    mutationFn: () => activitiesApi.sendDailyReport({ date }),
    onSuccess: (res) => {
      setSendResult(res.data);
      if (res.data.whatsappResult?.sent) {
        toast.success('Daily report sent to WhatsApp group!');
      } else {
        toast.error('WhatsApp send failed — see preview below.');
      }
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send report.'),
  });

  const copyToClipboard = () => {
    navigator.clipboard.writeText(preview);
    toast.success('Copied to clipboard!');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Post-Sales Report</h1>
          <p className="text-sm text-gray-500 mt-1">
            Compile and send your EOD WhatsApp report
          </p>
        </div>
      </div>

      {/* Date selector */}
      <div className="card p-4 flex items-center gap-3 flex-wrap">
        <label className="text-sm font-medium text-gray-700">Report Date:</label>
        <input
          type="date"
          className="input w-44"
          value={date}
          onChange={(e) => { setDate(e.target.value); setSendResult(null); }}
        />
        <button className="btn-secondary btn-sm" onClick={() => { setDate(today); setSendResult(null); }}>
          Today
        </button>
        <button className="btn-secondary btn-sm" onClick={() => refetchPreview()}>
          <RefreshCw size={14} />
        </button>
        <span className="text-sm text-gray-500 ml-auto">
          {actCount} activities found
        </span>
      </div>

      {/* WhatsApp preview */}
      <div className="card">
        <div className="card-header">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-green-600" />
            <h2 className="font-semibold text-gray-800">WhatsApp Message Preview</h2>
          </div>
          <button className="btn-secondary btn-sm" onClick={copyToClipboard} disabled={!preview}>
            <Copy size={14} /> Copy
          </button>
        </div>
        <div className="card-body">
          {previewLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
            </div>
          ) : preview ? (
            <pre className="bg-[#075e54] text-white rounded-xl p-5 font-sans text-sm leading-relaxed whitespace-pre-wrap shadow-inner">
              {preview}
            </pre>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <MessageSquare size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No activities logged for this date.</p>
              <p className="text-xs mt-1">Add activities first from the Activities page.</p>
            </div>
          )}
        </div>
      </div>

      {/* Send result */}
      {sendResult && (
        <div className={`card p-4 border-2 ${sendResult.whatsappResult?.sent ? 'border-green-400 bg-green-50' : 'border-amber-400 bg-amber-50'}`}>
          <div className="flex items-start gap-3">
            {sendResult.whatsappResult?.sent ? (
              <CheckCircle size={20} className="text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle size={20} className="text-amber-600 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium text-sm text-gray-900">{sendResult.message}</p>
              {sendResult.whatsappResult?.error && (
                <p className="text-xs text-red-600 mt-1">{sendResult.whatsappResult.error}</p>
              )}
              {!sendResult.whatsappResult?.sent && (
                <p className="text-xs text-gray-600 mt-1">
                  💡 You can copy the message above and paste it manually into WhatsApp.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="card p-5 bg-gray-50 border-dashed">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <Eye size={16} /> How the WhatsApp report works
        </h3>
        <ol className="text-sm text-gray-600 space-y-2 list-decimal list-inside">
          <li>Log all your day's activities using the <strong>Activities</strong> page or from individual SR pages.</li>
          <li>Click <strong>Send Report</strong> — the system will compile all activities for the selected date.</li>
          <li>The message is sent automatically to the <strong>"post-sales activity"</strong> WhatsApp group.</li>
          <li>If the bot isn't connected, use <strong>Copy</strong> and paste manually.</li>
        </ol>
        <div className="mt-3 text-xs text-gray-400 bg-white border border-gray-200 rounded-lg p-3">
          <strong>WhatsApp Bot Status:</strong> The bot must be initialized by the admin. 
          Check Settings → WhatsApp Status if auto-send isn't working.
        </div>
      </div>

      {/* Send button */}
      {preview && (
        <button
          className="btn-success w-full py-3 text-base"
          onClick={() => sendMutation.mutate()}
          disabled={sendMutation.isPending}
        >
          {sendMutation.isPending ? (
            <><Loader2 size={18} className="animate-spin" /> Sending...</>
          ) : (
            <><Send size={18} /> Send Daily Report to WhatsApp</>
          )}
        </button>
      )}
    </div>
  );
}
