/* IronKnuckle Chassis Circuit Engine
 * Electrical calculations only. No DOM, SVG, layout, or browser UI dependencies.
 * The visual interface supplies circuit state and asks for readings by test-point ID.
 * Training model: simplified 12V negative-ground rear lighting circuit.
 */
(function (root) {
  "use strict";

  const TEST_POINTS = Object.freeze({
    battery: "Battery positive", negative: "Battery negative",
    mainFuseIn: "Main fuse input", mainFuseOut: "Main fuse output",
    tailFuseIn: "Tail fuse input", tailFuseOut: "Tail fuse output",
    tailSwitchIn: "Tail switch input", tailSwitchOut: "Tail switch output",
    tailSplice: "Tail splice feed", leftTailIn: "Left lamp tail input",
    rightTailIn: "Right lamp tail input", leftBrakeIn: "Left lamp brake input",
    rightBrakeIn: "Right lamp brake input", leftGround: "Left lamp ground output",
    rightGround: "Right lamp ground output", brakeFuseIn: "Brake fuse input",
    brakeFuseOut: "Brake fuse output", brakeSwitchIn: "Brake pedal switch input",
    brakeSwitchOut: "Brake pedal switch output", brakeSplice: "Brake splice feed",
    ground: "Common ground splice"
  });

  function solveEquivalentResistance(edges, from, to) {
    if (from === to) return 0;
    const branches = edges.map(edge => Array.isArray(edge) ? { from: edge[0], to: edge[1], ohms: edge[2] } : edge)
      .filter(edge => edge && Number.isFinite(edge.ohms) && edge.ohms > 0);
    const connected = new Set([to]), queue = [to];
    while (queue.length) {
      const here = queue.shift();
      for (const edge of branches) {
        const next = edge.from === here ? edge.to : (edge.to === here ? edge.from : null);
        if (next !== null && !connected.has(next)) { connected.add(next); queue.push(next); }
      }
    }
    if (!connected.has(from)) return Infinity;
    const unknown = [...connected].filter(point => point !== to);
    const index = new Map(unknown.map((point, i) => [point, i]));
    const matrix = unknown.map(() => unknown.map(() => 0));
    const rhs = unknown.map(point => point === from ? 1 : 0);
    for (const edge of branches) {
      const conductance = 1 / edge.ohms;
      const i = index.get(edge.from), j = index.get(edge.to);
      if (i !== undefined) { matrix[i][i] += conductance; if (j !== undefined) matrix[i][j] -= conductance; }
      if (j !== undefined) { matrix[j][j] += conductance; if (i !== undefined) matrix[j][i] -= conductance; }
    }
    const n = rhs.length, augmented = matrix.map((row, i) => [...row, rhs[i]]);
    for (let col = 0; col < n; col++) {
      let pivot = col;
      for (let row = col + 1; row < n; row++) if (Math.abs(augmented[row][col]) > Math.abs(augmented[pivot][col])) pivot = row;
      if (Math.abs(augmented[pivot][col]) < 1e-12) return Infinity;
      [augmented[col], augmented[pivot]] = [augmented[pivot], augmented[col]];
      const divisor = augmented[col][col];
      for (let j = col; j <= n; j++) augmented[col][j] /= divisor;
      for (let row = 0; row < n; row++) {
        if (row === col) continue;
        const factor = augmented[row][col];
        for (let j = col; j <= n; j++) augmented[row][j] -= factor * augmented[col][j];
      }
    }
    const resistance = augmented[index.get(from)][n];
    return Number.isFinite(resistance) && resistance >= 0 ? resistance : Infinity;
  }

  // Fixed-voltage nodal solve; omit disconnected islands with no reference.
  function solvePoweredPoint(edges, point, source) {
    const fixed = {battery:source, negative:0};
    const connected = new Set(Object.keys(fixed));
    let changed=true;
    while(changed){changed=false;for(const [a,b] of edges){if(connected.has(a)&&!connected.has(b)){connected.add(b);changed=true;}if(connected.has(b)&&!connected.has(a)){connected.add(a);changed=true;}}}
    const nodes=[...connected].filter(n=>!Object.hasOwn(fixed,n));
    const index=new Map(nodes.map((n,i)=>[n,i]));
    const m=nodes.map(()=>Array(nodes.length+1).fill(0));
    for(const [a,b,r] of edges){for(const [x,y] of [[a,b],[b,a]]){if(!index.has(x))continue;const i=index.get(x),g=1/r;m[i][i]+=g;if(index.has(y))m[i][index.get(y)]-=g;else if(Object.hasOwn(fixed,y))m[i][nodes.length]+=g*fixed[y];}}
    for(let c=0;c<nodes.length;c++){let p=c;for(let i=c+1;i<nodes.length;i++)if(Math.abs(m[i][c])>Math.abs(m[p][c]))p=i;if(Math.abs(m[p][c])<1e-12)return NaN;[m[c],m[p]]=[m[p],m[c]];const d=m[c][c];for(let j=c;j<=nodes.length;j++)m[c][j]/=d;for(let i=0;i<nodes.length;i++){if(i===c)continue;const f=m[i][c];for(let j=c;j<=nodes.length;j++)m[i][j]-=f*m[c][j];}}
    return index.has(point)?m[index.get(point)][nodes.length]:NaN;
  }

  const DEFAULT_STATE = Object.freeze({
    tail: false, brake: false, fault: "none",
    mainFuseGood: true, tailFuseGood: true, brakeFuseGood: true,
    nominalVoltage: 12.6, powerIsolated: false
  });

  function createCircuit(initialState) {
    let state = { ...DEFAULT_STATE, ...(initialState || {}) };

    function setState(nextState) {
      state = { ...state, ...(nextState || {}) };
      return getState();
    }
    function getState() { return { ...state }; }

    function circuitEdges() {
      const edges = [];
      const add = (x, y, ohms, closed = true) => {
        if (closed) edges.push([x, y, ohms]); // One undirected branch; solver handles both terminals.
      };
      add("battery", "mainFuseIn", 0.005);
      add("mainFuseIn", "mainFuseOut", 0.002, state.mainFuseGood);
      add("mainFuseOut", "tailFuseIn", 0.005);
      add("mainFuseOut", "brakeFuseIn", 0.005);
      add("tailFuseIn", "tailFuseOut", 0.002, state.tailFuseGood);
      add("tailFuseOut", "tailSwitchIn", 0.002);
      add("tailSwitchIn", "tailSwitchOut", 0.005, state.tail);
      add("tailSwitchOut", "tailSplice", 0.005, state.fault !== "openTail");
      add("tailSplice", "leftTailIn", 0.005);
      add("tailSplice", "rightTailIn", 0.005);
      add("brakeFuseIn", "brakeFuseOut", 0.002, state.brakeFuseGood);
      add("brakeFuseOut", "brakeSwitchIn", 0.002);
      add("brakeSwitchIn", "brakeSwitchOut", 0.005, state.brake);
      add("brakeSwitchOut", "brakeSplice", 0.005, state.fault !== "openBrake");
      add("brakeSplice", "leftBrakeIn", 0.005);
      add("brakeSplice", "rightBrakeIn", 0.005);
      add("leftTailIn", "leftGround", 2.5, state.fault !== "lampOpen"); // Burnt lamp opens only this load element.
      add("rightTailIn", "rightGround", 2.5);
      add("leftBrakeIn", "leftGround", 2.5);
      add("rightBrakeIn", "rightGround", 2.5);
      const groundR = state.fault === "poorGround" ? 5 : 0.005;
      add("leftGround", "ground", groundR, state.fault !== "openGround");
      add("rightGround", "ground", groundR, state.fault !== "openGround");
      add("ground", "negative", 0.005, state.fault !== "openGround");

      return edges;
    }

    // Solve the same resistive topology used by the isolated ohmmeter.
    // A 10 MΩ virtual voltmeter supplies the reference for floating points.
    function voltageAt(point) {
      if (!Object.hasOwn(TEST_POINTS, point) || state.powerIsolated || !Number.isFinite(state.nominalVoltage)) return NaN;
      if (point === "battery") return state.nominalVoltage;
      if (point === "negative") return 0;
      const edges = circuitEdges();
      edges.push([point, "negative", 10000000]);
      return solvePoweredPoint(edges, point, state.nominalVoltage);
    }

    function resistanceBetween(a, b) {
      if (!state.powerIsolated) return NaN;
      if (!Object.hasOwn(TEST_POINTS,a) || !Object.hasOwn(TEST_POINTS,b)) return Infinity;
      return solveEquivalentResistance(circuitEdges(), a, b);
    }

    // Relative resistive load power, not a calibrated incandescent brightness model.
    function lampPowerFraction(kind, side) {
      if (!["tail","brake"].includes(kind) || !["left","right"].includes(side) || state.powerIsolated) return 0;
      if (kind==="tail" && side==="left" && state.fault==="lampOpen") return 0;
      const input=side+(kind==="tail"?"TailIn":"BrakeIn");
      const volts=voltageAt(input)-voltageAt(side+"Ground");
      return Number.isFinite(volts)?Math.min(1,(volts/12.6)**2):0;
    }
    function lampIsOn(kind, side) {
      return side ? lampPowerFraction(kind,side)>0.001 : ["left","right"].some(s=>lampPowerFraction(kind,s)>0.001);
    }

    return Object.freeze({ setState, getState, voltageAt, resistanceBetween, lampIsOn, lampPowerFraction });
  }

  root.IronKnuckleCircuitEngine = Object.freeze({ createCircuit, testPoints: TEST_POINTS, solveEquivalentResistance });
})(typeof window !== "undefined" ? window : globalThis);