import React from 'react';

export const CardSkeleton = () => (
  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 animate-pulse">
    <div className="flex justify-between items-center">
      <div className="h-5 bg-slate-200 rounded-md w-24"></div>
      <div className="h-4 bg-slate-200 rounded-full w-16"></div>
    </div>
    <div className="h-4 bg-slate-200 rounded-md w-36"></div>
    <div className="space-y-2 pt-2">
      <div className="h-7 bg-slate-200 rounded-md w-28"></div>
      <div className="h-4 bg-slate-200 rounded-md w-20"></div>
    </div>
    <div className="pt-2 flex gap-2">
      <div className="h-9 bg-slate-200 rounded-xl flex-1"></div>
      <div className="h-9 bg-slate-200 rounded-xl flex-1"></div>
    </div>
  </div>
);

export const TableRowSkeleton = ({ columns = 6 }) => (
  <tr className="animate-pulse border-b border-slate-100">
    {Array.from({ length: columns }).map((_, i) => (
      <td key={i} className="py-4 px-4">
        <div className="h-4 bg-slate-200 rounded w-full max-w-[120px]"></div>
      </td>
    ))}
  </tr>
);
