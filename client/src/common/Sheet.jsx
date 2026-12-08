export default function Sheet({
  cols,
  rows,
  onEdit,
  emptyText = 'No records found.',
}) {
  return (
    <div className="sheet-wrap">
      <table className="sheet">
        <thead>
          <tr>
            <th className="rn">#</th>
            {cols.map((c, i) => (
              <th key={c.k}>
                <span className="cl">{String.fromCharCode(65 + i)}</span>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>
              <td className="rn">{i + 1}</td>
              {cols.map((c) => (
                <td key={c.k} className={c.cls?.(r) || ''}>
                  {c.render ? (
                    c.render(r)
                  ) : onEdit && c.edit ? (
                    <input
                      type={c.type || 'text'}
                      defaultValue={r[c.k] ?? ''}
                      onBlur={(e) => {
                        if (e.target.value !== String(r[c.k] ?? '')) {
                          onEdit(r, c.k, e.target.value)
                        }
                      }}
                    />
                  ) : (
                    r[c.k]
                  )}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td className="rn" />
              <td className="empty" colSpan={cols.length}>
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
