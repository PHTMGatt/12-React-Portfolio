import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSEMBLE_FROM,
  KATANA,
  KATANA_FROM,
  katanaBounds,
  katanaPose,
  ASSEMBLE_TO,
  CAMERA_DISTANCE,
  FORWARD,
  HEADER,
  HOLD_TO,
  NECK_FORWARD,
  NECK_LIFT,
  NECK_SEAT,
  PIECES,
  armourLayout,
  armourPose,
  neckClearance,
  pieceBounds,
  reachBounds,
  rowProgress,
} from '../src/components/ArmourShowcase/armour.js';

const steps = (from, to, step = 0.005) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);
const close = (a, b, tolerance = 1e-9) => Math.abs(a - b) <= tolerance;
// The helmet is where it sits when the display is finished: facing the same
// way as the chest piece and NECK_FORWARD in front of its centre, measured
// along the way the display faces.
const inLine = (pose) =>
  close(pose.helmet.yaw, pose.cuirass.yaw) &&
  close(pose.helmet.x - pose.cuirass.x, Math.sin(pose.cuirass.yaw) * NECK_FORWARD) &&
  close(pose.helmet.z - pose.cuirass.z, Math.cos(pose.cuirass.yaw) * NECK_FORWARD);

test('featured 3D: row progress is 0 at the centre of the screen, positive below it', () => {
  assert.equal(rowProgress(450, 0, 900), 0);
  assert.equal(rowProgress(900, 0, 900), 0.5);
  assert.equal(rowProgress(0, 0, 900), -0.5);
  assert.equal(rowProgress(100, 0, 0), 0);
});

test('armour: the pieces start apart, well back and turned away', () => {
  for (const side of [1, -1, 0]) {
    const start = armourPose(ASSEMBLE_FROM + 0.2, side);
    const done = armourPose(0, side);
    assert.equal(start.assembled, 0);
    assert.equal(start.seat, 0);
    for (const name of ['helmet', 'cuirass']) {
      assert.ok(start[name].z < done[name].z - 1, `${name} starts further back`);
      assert.ok(Math.abs(start[name].yaw - done[name].yaw) > Math.PI / 2, `${name} starts turned away`);
    }
    // Apart: further from each other in height and to opposite sides.
    assert.ok(neckClearance(start) > NECK_LIFT + 0.1);
    assert.ok(Math.sign(start.helmet.x - done.helmet.x) === -Math.sign(start.cuirass.x - done.cuirass.x));
  }
});

test('armour: the finished display is one piece, forward, and holds through the middle of the screen', () => {
  for (const side of [1, -1, 0]) {
    const rest = armourPose(0, side);
    for (const progress of steps(HOLD_TO, ASSEMBLE_TO)) {
      const pose = armourPose(progress, side);
      assert.equal(pose.assembled, 1);
      assert.equal(pose.seat, 1);
      // Helmet over the chest piece, seated on the collar, facing the same way.
      assert.ok(inLine(pose));
      assert.ok(close(neckClearance(pose), -NECK_SEAT));
      // Toward the reader, and only turning a few degrees while it holds.
      assert.ok(close(pose.cuirass.z, FORWARD));
      assert.ok(pose.helmet.z > FORWARD);
      assert.ok(Math.abs(pose.cuirass.yaw - rest.cuirass.yaw) < 0.12);
    }
    // It holds for at least a third of a screen of scrolling.
    assert.ok(ASSEMBLE_TO - HOLD_TO >= 0.33);
    // Beside the text it faces the text; above the text it faces nearly ahead.
    if (side) assert.equal(Math.sign(rest.cuirass.yaw), -side);
    else assert.ok(Math.abs(rest.cuirass.yaw) < 0.15);
  }
});

test('armour: the pieces never cut into each other', () => {
  for (const side of [1, -1, 0]) {
    for (const progress of steps(-1.5, 1.5)) {
      const pose = armourPose(progress, side);
      const clearance = neckClearance(pose);
      // The helmet only comes down onto the collar once the two are in line:
      // same place, same way round, same depth apart as when finished.
      if (!inLine(pose)) assert.ok(clearance >= NECK_LIFT - NECK_SEAT - 1e-9, `clear air at ${progress.toFixed(3)}: ${clearance}`);
      assert.ok(clearance >= -NECK_SEAT - 1e-9, `never lower than seated at ${progress.toFixed(3)}`);
    }
  }
});

test('armour: the motion follows the scroll position only, smoothly, and reverses', () => {
  for (const side of [1, -1, 0]) {
    let previous = armourPose(1.5, side);
    for (const progress of steps(-1.5, 1.5, 0.002).reverse()) {
      const pose = armourPose(progress, side);
      // The same position always gives the same pose, in either direction.
      assert.deepEqual(pose, armourPose(progress, side));
      // No jumps: a small scroll is a small move.
      for (const name of ['helmet', 'cuirass']) {
        for (const axis of ['x', 'y', 'z', 'yaw']) {
          // The helmet's one full turn moves yaw faster: at most about 3.5
          // degrees for a scroll of two pixels on a 900px screen.
          const most = axis === 'yaw' ? 0.06 : 0.02;
          assert.ok(Math.abs(pose[name][axis] - previous[name][axis]) < most, `${name}.${axis} jumps at ${progress.toFixed(3)}`);
        }
      }
      // It only ever comes together on the way in.
      assert.ok(pose.assembled >= previous.assembled - 1e-9);
      previous = pose;
    }
  }
});

test('armour: bounds contain each piece and grow as it comes forward', () => {
  const back = pieceBounds('helmet', { x: 0, y: 0, z: -1, yaw: 0 });
  const front = pieceBounds('helmet', { x: 0, y: 0, z: 0.2, yaw: 0 });
  assert.ok(front.right > back.right && front.bottom > back.bottom);
  assert.ok(front.right >= PIECES.helmet.width / 2 && front.bottom >= PIECES.helmet.height / 2);
  // Turned sideways, its depth is what reaches across the screen.
  const turned = pieceBounds('cuirass', { x: 0, y: 0, z: 0, yaw: Math.PI / 2 });
  assert.ok(turned.right < pieceBounds('cuirass', { x: 0, y: 0, z: 0, yaw: 0 }).right);
  // The camera is outside everything the pieces reach.
  assert.ok(CAMERA_DISTANCE > 1.5);
});

// The rows as the site lays them out, in screen pixels, with the display
// centred on the screen.
const screens = [
  {
    name: '1918x950',
    viewWidth: 1918,
    viewHeight: 950,
    stacked: false,
    stage: { left: 379, right: 1539, top: 16, bottom: 934 },
    media: { left: 987, right: 1539, top: 320, bottom: 630 },
    content: { left: 379, right: 957, top: 201, bottom: 729 },
  },
  {
    name: '1440x900',
    viewWidth: 1440,
    viewHeight: 900,
    stacked: false,
    stage: { left: 140, right: 1300, top: 11, bottom: 889 },
    media: { left: 748, right: 1300, top: 295, bottom: 605 },
    content: { left: 140, right: 718, top: 212, bottom: 740 },
  },
  {
    name: '390x844',
    viewWidth: 390,
    viewHeight: 844,
    stacked: true,
    stage: { left: 16, right: 374, top: 150, bottom: 1400 },
    media: { left: 16, right: 374, top: 506, bottom: 707 },
    content: { left: 16, right: 374, top: 731, bottom: 1400 },
  },
  {
    name: '844x390',
    viewWidth: 844,
    viewHeight: 390,
    stacked: true,
    stage: { left: 16, right: 828, top: -60, bottom: 1000 },
    media: { left: 16, right: 828, top: -28, bottom: 429 },
    content: { left: 16, right: 828, top: 453, bottom: 1000 },
  },
];

test('armour: at every screen size the display stays inside its canvas, clear of the text', () => {
  for (const ending of ['side', 'back'])
  for (const screen of screens) {
    const layout = armourLayout({ ...screen, ending });
    const { canvas, anchor, height } = layout;
    // The canvas never reaches the row's text or leaves the row's own space.
    assert.ok(canvas.top >= screen.stage.top && canvas.bottom <= screen.stage.bottom, `${screen.name}: canvas inside the stage`);
    if (screen.stacked) assert.ok(canvas.bottom <= screen.content.top, `${screen.name}: canvas above the text`);
    else assert.ok(canvas.left >= screen.content.right || canvas.right <= screen.content.left, `${screen.name}: canvas beside the text`);
    assert.ok(canvas.left >= 0 && canvas.right <= screen.viewWidth, `${screen.name}: no sideways overflow`);
    // Big: most of the screen's height under the header, or as wide as a
    // phone allows.
    assert.ok(height >= Math.min((screen.viewHeight - HEADER) * 0.6, screen.viewWidth * 0.95), `${screen.name}: display height ${height}`);
    // No piece reaches the canvas edge at any scroll position.
    for (const progress of steps(-1.5, 1.5, 0.01)) {
      const pose = armourPose(progress, layout.side, ending);
      for (const name of ['helmet', 'cuirass']) {
        const box = pieceBounds(name, pose[name]);
        assert.ok(anchor.x + box.left * height >= canvas.left, `${screen.name}: ${name} left at ${progress.toFixed(2)}`);
        assert.ok(anchor.x + box.right * height <= canvas.right, `${screen.name}: ${name} right at ${progress.toFixed(2)}`);
        assert.ok(anchor.y + box.top * height >= canvas.top, `${screen.name}: ${name} top at ${progress.toFixed(2)}`);
        assert.ok(anchor.y + box.bottom * height <= canvas.bottom, `${screen.name}: ${name} bottom at ${progress.toFixed(2)}`);
      }
      // The katana too, wherever it can be seen.
      const katana = pose.katana;
      if (katana.show > 0) {
        const box = katanaBounds(katana, undefined, katana.frame && pose.cuirass);
        assert.ok(anchor.x + box.left * height >= canvas.left, `${screen.name}: katana left at ${progress.toFixed(2)}`);
        assert.ok(anchor.x + box.right * height <= canvas.right, `${screen.name}: katana right at ${progress.toFixed(2)}`);
        assert.ok(anchor.y + box.top * height >= canvas.top, `${screen.name}: katana top at ${progress.toFixed(2)}`);
        assert.ok(anchor.y + box.bottom * height <= canvas.bottom, `${screen.name}: katana bottom at ${progress.toFixed(2)}`);
      }
    }
  }
});

test('armour: the reach covers every pose', () => {
  for (const side of [1, -1, 0]) {
    const reach = reachBounds(side);
    assert.ok(reach.left < -PIECES.cuirass.width / 2 && reach.right > PIECES.cuirass.width / 2);
    assert.ok(reach.top < -0.5 && reach.bottom > 0.5);
  }
});

test('armour: the katana lands point down beside the chest piece, after the helmet is seated', () => {
  for (const side of [1, -1, 0]) {
    const turn = side || 1;
    // Not on the page until the helmet is nearly seated.
    assert.equal(katanaPose(0.3, side).show, 0);
    assert.ok(armourPose(KATANA_FROM, side).seat > 0.9);
    const rest = katanaPose(-0.6, side);
    assert.equal(rest.landed, 1);
    // Upright, point down: its own +x (the hilt) points up.
    assert.ok(Math.sin(rest.tilt) > 0.99);
    // Beside the chest piece, never across it.
    for (const progress of steps(-1.5, 1.5, 0.01)) {
      const pose = katanaPose(progress, side);
      if (pose.show > 0) assert.ok(pose.x * turn - KATANA.thickness / 2 > PIECES.cuirass.width / 2 - 0.02, `clear at ${progress}`);
    }
  }
});
