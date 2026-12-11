"use client";

export function SafetyIslandDiagram() {
  return (
    <div className="panel p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#CCFF00]">
            Reference R&amp;D Architecture · Functional Safety Island Layer
          </span>
          <h2 className="mt-0.5 text-sm font-semibold text-[#E8EDF5]">
            Where Takt (<code className="text-[#CCFF00]">/dev/takt0</code>) Plugs Into Modern QNX 8.0 Physical AI Stacks
          </h2>
        </div>
        <span className="rounded border border-[#262626] bg-[#000000] px-2 py-0.5 font-mono text-[10px] text-[#8B95A7]">
          Pre-Certification R&amp;D Reference · ISO 26262 / IEC 62304 Path
        </span>
      </div>

      <svg
        viewBox="0 0 860 220"
        className="h-auto w-full"
        role="img"
        aria-label="Diagram showing Takt plugging into the Inside-Out Robot Safety and Functional Safety Island layer between raw sensors, untrusted agents, and physical actuators"
      >
        {/* Left: Raw Sensors & Untrusted Domain */}
        <rect x="12" y="18" width="186" height="82" rx="4" fill="#000000" stroke="#262626" strokeWidth="1.5" />
        <text x="24" y="40" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Physical Sensors
        </text>
        <text x="24" y="58" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          LiDAR · IMU · Torque · ECG
        </text>
        <text x="24" y="76" fill="#CCFF00" fontSize="10" fontFamily="monospace">
          Monotonic Epoch Stamp
        </text>

        <rect x="12" y="118" width="186" height="84" rx="4" fill="#171214" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="24" y="140" fill="#F59E0B" fontSize="11" fontWeight="600" fontFamily="monospace">
          Untrusted / SRT Domain
        </text>
        <text x="24" y="158" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          VLA Agent · Cockpit LLM
        </text>
        <text x="24" y="176" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          Prio 15 · Isolated SHM Handle
        </text>

        {/* Arrows into Safety Island */}
        <line x1="198" y1="59" x2="246" y2="59" stroke="#CCFF00" strokeWidth="2" />
        <polygon points="246,54 256,59 246,64" fill="#CCFF00" />

        <line x1="198" y1="160" x2="246" y2="160" stroke="#F59E0B" strokeWidth="1.8" strokeDasharray="4 2" />
        <polygon points="246,155 256,160 246,165" fill="#F59E0B" />

        {/* Center: QNX OS 8.0 Functional Safety Island (/dev/takt0) */}
        <rect x="258" y="12" width="406" height="196" rx="6" fill="#0D131A" stroke="#CCFF00" strokeWidth="1.8" />
        <text x="272" y="32" fill="#CCFF00" fontSize="11" fontWeight="700" fontFamily="monospace">
          QNX OS 8.0 FUNCTIONAL SAFETY ISLAND — /dev/takt0 (taktd)
        </text>
        <text x="272" y="47" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          procmgr_ability() Locked · mlockall() Static Arena · ConnectClientInfoExt() ACL
        </text>

        {/* Block 1: AI Monitor */}
        <rect x="274" y="60" width="116" height="84" rx="4" fill="#0A0A0A" stroke="#262626" strokeWidth="1.2" />
        <text x="284" y="80" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          1. AI Monitor
        </text>
        <text x="284" y="98" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          INT8 .takt AVX2
        </text>
        <text x="284" y="113" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          Epoch Freshness
        </text>
        <text x="284" y="128" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          OOD L1 Norm Gate
        </text>

        {/* Block 2: Decision Maker */}
        <rect x="404" y="60" width="126" height="84" rx="4" fill="#0A0A0A" stroke="#10B981" strokeWidth="1.4" />
        <text x="414" y="80" fill="#10B981" fontSize="11" fontWeight="600" fontFamily="monospace">
          2. Decision Maker
        </text>
        <text x="414" y="98" fill="#E8EDF5" fontSize="9.5" fontFamily="monospace">
          G_rob + Pi_safe
        </text>
        <text x="414" y="113" fill="#E8EDF5" fontSize="9.5" fontFamily="monospace">
          Burns-Davis AMC
        </text>
        <text x="414" y="128" fill="#EF4444" fontSize="9.5" fontFamily="monospace">
          Simplex HAC Switch
        </text>

        {/* Block 3: Event Logger */}
        <rect x="544" y="60" width="106" height="84" rx="4" fill="#0A0A0A" stroke="#262626" strokeWidth="1.2" />
        <text x="554" y="80" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          3. Audit Log
        </text>
        <text x="554" y="98" fill="#CCFF00" fontSize="9.5" fontFamily="monospace">
          slog2f() Ring
        </text>
        <text x="554" y="113" fill="#CCFF00" fontSize="9.5" fontFamily="monospace">
          TraceEvent()
        </text>
        <text x="554" y="128" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          ClockCycles()
        </text>

        {/* Internal flow arrows */}
        <line x1="390" y1="102" x2="404" y2="102" stroke="#10B981" strokeWidth="1.6" />
        <line x1="530" y1="102" x2="544" y2="102" stroke="#CCFF00" strokeWidth="1.6" />

        {/* Bottom strip inside island */}
        <rect x="274" y="156" width="376" height="38" rx="4" fill="#000000" stroke="#262626" />
        <text x="286" y="179" fill="#10B981" fontSize="10" fontFamily="monospace">
          SCHED_FIFO Prio 60 Inheritance · Zero Hot-Path malloc · ESRCH + takt_watch Respawn
        </text>

        {/* Arrow out to Physical Actuators */}
        <line x1="664" y1="102" x2="704" y2="102" stroke="#10B981" strokeWidth="2.5" />
        <polygon points="704,96 716,102 704,108" fill="#10B981" />

        {/* Right: Physical Actuators */}
        <rect x="718" y="48" width="130" height="114" rx="4" fill="#0C1915" stroke="#10B981" strokeWidth="1.6" />
        <text x="730" y="74" fill="#10B981" fontSize="11" fontWeight="700" fontFamily="monospace">
          Authorized
        </text>
        <text x="730" y="91" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Actuators
        </text>
        <text x="730" y="112" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          Joint Torques
        </text>
        <text x="730" y="127" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          Steer / Brake
        </text>
        <text x="730" y="142" fill="#8B95A7" fontSize="9.5" fontFamily="monospace">
          Valves / Pumps
        </text>
      </svg>
    </div>
  );
}
