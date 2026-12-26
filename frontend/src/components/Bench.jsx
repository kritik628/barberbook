// The waiting bench, empty except for yesterday's newspaper.
function Bench() {
  return (
    <div className="wall" aria-hidden="true">
      <svg className="bench" viewBox="0 0 520 170">
        <g fill="#8a4b22">
          <rect x="40" y="14" width="440" height="15" rx="3" />
          <rect x="40" y="37" width="440" height="15" rx="3" />
          <rect x="40" y="60" width="440" height="15" rx="3" />
          <rect x="22" y="94" width="476" height="17" rx="4" />
        </g>
        <g fill="#5a2e13">
          <rect x="66" y="6" width="11" height="90" />
          <rect x="254" y="6" width="11" height="90" />
          <rect x="443" y="6" width="11" height="90" />
          <rect x="22" y="111" width="476" height="6" />
          <path d="M52 117h15l-5 53H48zM453 117h15l4 53h-14zM252 117h15v53h-15z" />
        </g>
        <g transform="rotate(-3 350 88)">
          <path d="M312 80l70-5 8 17-72 5z" fill="#fbfbf7" />
          <path d="M319 83l27-2M321 87l27-2M323 91l27-2M353 80l23-2 3 9-23 2z" stroke="#7b8788" strokeWidth="1.6" fill="none" />
        </g>
      </svg>
    </div>
  );
}

export default Bench;
