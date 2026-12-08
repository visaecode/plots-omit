import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, FileSpreadsheet, Calendar, RefreshCw } from 'lucide-react';
import { db, sync } from '../../db/database';
import {
  exportSchedulePDF,
  exportScheduleSpreadsheet,
  exportScheduleICS,
} from '../../lib/scheduleUtils';
import Sheet from '../../common/Sheet';

export default function Exports() {
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const blocks = useLiveQuery(
    () => db.blocks.where('term').equals('current').toArray(),
    [],
    []
  );
  const outbox = useLiveQuery(() => db.outbox.toArray(), [], []);
  const facMap = Object.fromEntries(fac.map((x) => [x.id, x]));

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          {/* <h2>Exports & Offline Sync Queue</h2>
          <p className="muted">
            Generate printable PDF reports, Excel spreadsheets, or calendar files offline.
          </p> */}
        </div>
      </div>

      <div className="export-grid">
        <div className="card-panel export-card">
          <FileText size={24} className="export-icon" />
          <h3>Master Schedule PDF</h3>
          <p className="muted">
            Formatted tabular schedule ready for department posting and dean sign-off.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!blocks.length}
            onClick={() => exportSchedulePDF(blocks, facMap, 'OMIT Master Schedule')}
          >
            Download PDF
          </button>
        </div>

        <div className="card-panel export-card">
          <FileSpreadsheet size={24} className="export-icon" />
          <h3>Excel & CSV Workbook</h3>
          <p className="muted">
            Raw tabular class assignments for registrar encoding and spreadsheet audits.
          </p>
          <div className="action-bar">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!blocks.length}
              onClick={() => exportScheduleSpreadsheet(blocks, facMap, 'xlsx')}
            >
              Download .XLSX
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!blocks.length}
              onClick={() => exportScheduleSpreadsheet(blocks, facMap, 'csv')}
            >
              Download .CSV
            </button>
          </div>
        </div>

        <div className="card-panel export-card">
          <Calendar size={24} className="export-icon" />
          <h3>Calendar Feed (.ICS)</h3>
          <p className="muted">
            Import plotted class schedules into Google Calendar, Outlook, or Apple Calendar.
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!blocks.length}
            onClick={() => exportScheduleICS(blocks, facMap)}
          >
            Download .ICS
          </button>
        </div>
      </div>

      <div className="card-panel">
        <div className="panel-head">
          <h3>Pending Offline Sync Outbox ({outbox.length})</h3>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            disabled={!outbox.length || !navigator.onLine}
            onClick={sync}
          >
            <RefreshCw size={13} />
            <span>Sync Now</span>
          </button>
        </div>
        <Sheet
          rows={outbox}
          emptyText="All local changes are synced with the server."
          cols={[
            { k: 'table', label: 'Target Table' },
            { k: 'op', label: 'Operation' },
            {
              k: 'at',
              label: 'Queued At',
              render: (r) => new Date(r.at).toLocaleString(),
            },
          ]}
        />
      </div>
    </div>
  );
}
