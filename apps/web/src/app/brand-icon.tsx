export function BrandIcon({ size }: { size: number }) {
  const ring = Math.round(size * 0.42);
  const stroke = Math.max(3, Math.round(size * 0.09));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#111318',
        borderRadius: Math.round(size * 0.24),
      }}
    >
      <div
        style={{
          width: ring,
          height: ring,
          borderRadius: ring,
          border: `${stroke}px solid #f5f7fa`,
          display: 'flex',
        }}
      />
    </div>
  );
}
