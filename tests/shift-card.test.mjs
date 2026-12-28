import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import * as calendar from '../src/utils/calendar.ts';
import { palettes } from '../src/theme/palette.ts';

const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');
const jsx = (type, props) => ({ type, props: props ?? {} });
const runtime = { jsx, jsxs: jsx, Fragment: 'Fragment' };
const react = {
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
};
const alerts = [];
const navigation = [];
const layoutAnimation = {
  Types: { easeInEaseOut: 'easeInEaseOut' },
  Properties: { opacity: 'opacity' },
  create: () => ({}), configureNext: () => {},
};
const native = {
  View: 'View', Text: 'Text', Pressable: 'Pressable', ActivityIndicator: 'ActivityIndicator',
  StyleSheet: { create: (styles) => styles },
  Alert: { alert: (...args) => alerts.push(args) },
  Animated: {
    Value: class { interpolate() { return 'rotation'; } },
    View: 'AnimatedView',
    timing: () => ({ start() {}, stop() {} }),
  },
  LayoutAnimation: layoutAnimation,
};
const mocks = {
  react,
  'react/jsx-runtime': runtime,
  'react-native': native,
  '@expo/vector-icons/Ionicons': 'Ionicons',
  'expo-router': { router: { push: (target) => navigation.push(target) } },
  '../theme/ThemeProvider': { useTheme: () => ({ colors: palettes.light }) },
  '../utils/calendar': calendar,
  './GlassCard': 'GlassCard',
  './StatusBadge': 'StatusBadge',
  './AppButton': 'AppButton',
};

function load(path, overrides = {}) {
  const filename = new URL(path, import.meta.url);
  const source = readFileSync(filename, 'utf8');
  const { code } = transformSync(source, {
    filename: filename.pathname, babelrc: false, configFile: false,
    presets: [[require.resolve('@babel/preset-typescript'), { allExtensions: true, isTSX: true }]],
    plugins: [[require.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }],
      require.resolve('@babel/plugin-transform-modules-commonjs')],
  });
  const module = { exports: {} };
  const localRequire = (name) => {
    if (name in overrides) return overrides[name];
    if (name in mocks) return mocks[name];
    throw new Error(`Unexpected component import: ${name}`);
  };
  runInNewContext(`(function(require, module, exports) { ${code}\n})`, { Date, setInterval, clearInterval, setTimeout, clearTimeout })(
    localRequire, module, module.exports,
  );
  return module.exports;
}

const AppButton = load('../src/components/AppButton.tsx').default;
const ApplicantRow = load('../src/components/ApplicantRow.tsx', { './AppButton': AppButton }).default;
const ShiftCard = load('../src/components/ShiftCard.tsx', {
  './ApplicantRow': ApplicantRow, './AppButton': AppButton,
}).default;

function render(node) {
  if (Array.isArray(node)) return node.flatMap((item) => render(item));
  if (!node || typeof node !== 'object') return [node];
  if (typeof node.type === 'function') return render(node.type(node.props));
  return [{ ...node, children: render(node.props.children) }];
}

function find(nodes, predicate) {
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    if (predicate(node)) return node;
    const child = find(node.children ?? [], predicate);
    if (child) return child;
  }
}

function press(node) {
  let stopped = false;
  node.props.onPress({ stopPropagation: () => { stopped = true; } });
  assert.equal(stopped, true);
}

function buttonStyle(node) {
  return Object.assign({}, ...node.props.style({ pressed: false }).filter(Boolean));
}

const shift = {
  id: 'shift', companyId: 'company', shiftType: 'morning', date: '2099-01-01',
  start: '06:00', end: '14:00', acceptedCount: 1, capacity: 1,
};
const application = { id: 'application', shiftId: 'shift', workerEmail: 'long.email.address@example.com', status: 'pending' };
function card(overrides = {}) {
  return render(ShiftCard({
    shift, applications: [application], user: { uid: 'company', email: 'company@example.com' }, role: 'company',
    busy: false, loading: false, decisionInProgress: null, expanded: true, onToggleApplicants() {},
    applicationsReady: true, onApply() {}, onDecide() {}, onWithdraw() {}, onCancel() {},
    ...overrides,
  }));
}

test('company card isolates edit, expand, and confirmed cancellation actions', () => {
  alerts.length = 0;
  navigation.length = 0;
  let cancelled = 0;
  const toggled = [];
  const nodes = card({ onCancel: () => cancelled++, onToggleApplicants: (id) => toggled.push(id) });
  const button = (label) => find(nodes, (node) => node.type === 'Pressable' && node.props.accessibilityLabel === label &&
    find(node.children, (child) => child.type === 'Ionicons'));
  const edit = button('Edit shift');
  const cancel = button('Cancel shift');
  assert.equal(buttonStyle(edit).minHeight, 50);
  assert.equal(buttonStyle(cancel).width, 50);
  assert.ok(find(nodes, (node) => node.type === 'View' && node.props.style?.alignItems === 'flex-start' &&
    node.props.style?.flexDirection === 'row' && find(node.children, (child) => child === edit)));
  assert.ok(find(nodes, (node) => node.type === 'View' && node.props.style?.marginLeft === 'auto' &&
    node.props.style?.alignSelf === 'flex-start' && find(node.children, (child) => child === cancel)));
  assert.equal(find(edit.children, (node) => node.type === 'Ionicons').props.color, palettes.light.muted);
  assert.equal(buttonStyle(edit).backgroundColor, 'transparent');
  assert.equal(buttonStyle(edit).borderRadius, 14);
  assert.equal(buttonStyle(cancel).backgroundColor, palettes.light.destructiveFill);
  assert.equal(buttonStyle(cancel).borderRadius, 14);
  assert.equal(find(cancel.children, (node) => node.type === 'Ionicons').props.color, palettes.light.onPrimary);
  press(edit);
  assert.equal(navigation.length, 1);
  assert.equal(navigation[0].params.id, 'shift');
  press(find(nodes, (node) => node.type === 'Pressable' && node.props.accessibilityLabel === 'Edit shift' &&
    !find(node.children, (child) => child.type === 'Ionicons')));
  assert.equal(navigation.length, 2);
  press(cancel);
  assert.equal(cancelled, 0);
  assert.equal(alerts[0][0], 'Cancel this shift?');
  assert.equal(alerts[0][1], 'Applicants can still see the cancelled shift.');
  alerts[0][2].find((item) => item.style === 'destructive').onPress();
  assert.equal(cancelled, 1);
  const applicants = find(nodes, (node) => node.type === 'Pressable' && node.props.accessibilityState?.expanded === true);
  assert.equal(buttonStyle(applicants).borderRadius, 14);
  assert.ok(find(applicants.children, (node) => node.type === 'Text' && node.props.children === 'Hide applicants'));
  assert.equal(find(applicants.children, (node) => node.type === 'Ionicons'), undefined);
  press(applicants);
  assert.deepEqual(toggled, ['shift']);
  assert.equal(navigation.length, 2);
});

test('full and read-only cards preserve applicant visibility and disable unsafe actions', () => {
  const nodes = card();
  const accept = find(nodes, (node) => node.props?.accessibilityLabel === `Accept application from ${application.workerEmail}`);
  assert.equal(accept.props.disabled, true);
  assert.equal(accept.props.accessibilityHint, 'Shift is full.');
  assert.ok(find(nodes, (node) => node.type === 'Text' && node.props.children === 'Shift is full.'));
  assert.equal(find(nodes, (node) => node.props?.accessibilityLabel === `Applicant ${application.workerEmail}`).props.numberOfLines, 1);
  assert.ok(find(nodes, (node) => node.type === 'StatusBadge' && node.props.status === 'full'));
  assert.ok(find(nodes, (node) => node.type === 'Text' &&
    typeof node.props.children === 'string' && node.props.children.includes('times are locked')));

  for (const readonlyShift of [{ ...shift, cancelled: true }, { ...shift, date: '2020-01-01' }]) {
    const readonly = card({ shift: readonlyShift });
    assert.equal(find(readonly, (node) => node.props?.accessibilityLabel === 'Cancel shift'), undefined);
    assert.equal(find(readonly, (node) => node.props?.accessibilityLabel === 'Edit shift'), undefined);
    assert.equal(find(readonly, (node) => node.props?.accessibilityLabel?.startsWith('Accept application')), undefined);
    assert.equal(find(readonly, (node) => node.props?.accessibilityLabel?.startsWith('Reject application')), undefined);
    assert.ok(find(readonly, (node) => node.type === 'Pressable' && node.props.accessibilityState?.expanded === true));
    assert.ok(find(readonly, (node) => node.props?.accessibilityLabel === `Applicant ${application.workerEmail}`));
  }
});

test('pending applicant actions show text and make only the selected decision', () => {
  const decisions = [];
  const nodes = card({ shift: { ...shift, acceptedCount: 0 }, onDecide: (_application, decision) => decisions.push(decision) });
  const accept = find(nodes, (node) => node.props?.accessibilityLabel === `Accept application from ${application.workerEmail}`);
  const reject = find(nodes, (node) => node.props?.accessibilityLabel === `Reject application from ${application.workerEmail}`);
  assert.equal(accept.props.disabled, false);
  assert.equal(buttonStyle(accept).minHeight, 56);
  assert.equal(buttonStyle(reject).minHeight, 56);
  assert.equal(buttonStyle(accept).borderRadius, 14);
  assert.equal(buttonStyle(reject).borderRadius, 14);
  assert.equal(buttonStyle(accept).backgroundColor, palettes.light.successFill);
  assert.equal(buttonStyle(reject).backgroundColor, palettes.light.destructiveFill);
  assert.equal(find(accept.children, (node) => node.type === 'Text').props.style[1].color, palettes.light.onPrimary);
  assert.equal(find(reject.children, (node) => node.type === 'Text').props.style[1].color, palettes.light.onPrimary);
  assert.ok(find(accept.children, (node) => node.type === 'Text' && node.props.children === 'Accept'));
  assert.ok(find(reject.children, (node) => node.type === 'Text' && node.props.children === 'Reject'));
  press(accept);
  press(reject);
  assert.deepEqual(decisions, ['accepted', 'rejected']);
});

test('button variants use theme colors and shared row layout in both themes', () => {
  for (const colors of Object.values(palettes)) {
    const theme = { useTheme: () => ({ colors }) };
    const Button = load('../src/components/AppButton.tsx', { '../theme/ThemeProvider': theme }).default;
    for (const [variant, background, text] of [
      ['primary', 'transparent', colors.onPrimary], ['secondary', 'transparent', colors.text],
      ['text', 'transparent', colors.text], ['accept', colors.successFill, colors.onPrimary],
      ['reject', colors.destructiveFill, colors.onPrimary],
    ]) {
      const nodes = render(Button({ title: variant, variant, icon: 'checkmark', onPress() {} }));
      const button = find(nodes, (node) => node.type === 'Pressable');
      const style = buttonStyle(button);
      assert.equal(button.props.cssInterop, false);
      assert.equal(style.backgroundColor, background);
      assert.equal(style.borderRadius, 14);
      assert.equal(style.minHeight, 50);
      assert.equal(style.paddingHorizontal, 16);
      assert.equal(style.flexDirection, 'row');
      assert.equal(style.gap, 8);
      assert.equal(style.borderWidth, variant === 'secondary' ? 1 : 0);
      if (variant === 'secondary') assert.equal(style.borderColor, colors.border);
      const label = find(button.children, (node) => node.type === 'Text');
      assert.equal(label.props.style[0].fontSize, 16);
      assert.equal(label.props.style[0].fontWeight, '600');
      assert.equal(label.props.style[1].color, text);
      assert.ok(button.children.some((node) => node?.type === 'Ionicons'));
      assert.ok(button.children.some((node) => node?.type === 'Text'));
      assert.equal(Object.assign({}, ...button.props.style({ pressed: true }).filter(Boolean)).opacity, 0.85);
      assert.equal(!!find(button.children, (node) => node.props?.className === 'bg-brand'), variant === 'primary');
    }
  }
});

test('disabled and loading buttons cannot be pressed', () => {
  for (const variant of ['primary', 'secondary', 'text', 'accept', 'reject']) {
    for (const state of [{}, { disabled: true }, { loading: true }]) {
      let presses = 0;
      const nodes = render(AppButton({ title: variant, variant, onPress() { presses++; }, ...state }));
      const button = find(nodes, (node) => node.type === 'Pressable');
      const unavailable = !!(state.disabled || state.loading);
      assert.equal(button.props.disabled, unavailable);
      assert.equal(buttonStyle(button).opacity, unavailable ? 0.5 : undefined);
      assert.equal(!!find(nodes, (node) => node.type === 'ActivityIndicator'), !!state.loading);
      press(button);
      assert.equal(presses, unavailable ? 0 : 1);
    }
  }
});

test('worker apply button applies to the selected shift', () => {
  const timestamp = { toMillis: () => Date.UTC(2099, 0, 1, 6) };
  const availableShift = { ...shift, acceptedCount: 0, startAt: timestamp, endAt: timestamp };
  let applied;
  const nodes = card({ role: 'worker', user: { uid: 'worker', email: 'worker@example.com' },
    shift: availableShift, applications: [], onApply: (value) => { applied = value; } });
  const apply = find(nodes, (node) => node.type === 'Pressable' &&
    find(node.children, (child) => child.type === 'Text' && child.props.children === 'Apply'));
  assert.ok(apply);
  assert.equal(apply.props.disabled, false);
  assert.equal(buttonStyle(apply).borderRadius, 14);
  press(apply);
  assert.equal(applied, availableShift);
});

test('calendar Today button selects today', () => {
  const MonthCalendar = load('../src/components/MonthCalendar.tsx', {
    react: { ...react, useMemo: (callback) => callback() },
    './AppButton': AppButton,
  }).default;
  let selected;
  const nodes = render(MonthCalendar({ summaries: {}, role: 'worker', selected: '2099-01-01',
    onSelect: (date) => { selected = date; } }));
  const today = find(nodes, (node) => node.type === 'Pressable' &&
    find(node.children, (child) => child.type === 'Text' && child.props.children === 'Today'));
  assert.ok(today);
  assert.equal(buttonStyle(today).borderRadius, 14);
  press(today);
  assert.equal(selected, calendar.dateKey(new Date()));
});

test('tab navigation uses distinct selected icons and respects reduced motion', () => {
  const Tabs = (props) => jsx('Tabs', props);
  Tabs.Screen = 'TabScreen';
  for (const [role, reduced] of [['worker', false], ['company', true]]) {
    const colors = role === 'worker' ? palettes.light : palettes.dark;
    const TabLayout = load('../src/app/(tabs)/_layout.tsx', {
      'expo-router': { Redirect: 'Redirect', Tabs },
      'react-native-reanimated': { useReducedMotion: () => reduced },
      '../../components/SessionStatusScreen': 'SessionStatusScreen',
      '../../hooks/AuthProvider': { useSession: () => ({ status: 'ready', user: { uid: 'user' }, role }) },
      '../../hooks/ShiftDataProvider': { ShiftDataProvider: 'ShiftDataProvider' },
      '../../theme/ThemeProvider': { useTheme: () => ({ colors }) },
    }).default;
    const nodes = render(TabLayout());
    const tabs = find(nodes, (node) => node.type === 'Tabs');
    assert.equal(tabs.props.screenOptions.animation, reduced ? 'none' : 'fade');
    for (const [name, active, inactive] of [
      ['calendar', 'calendar', 'calendar-outline'],
      ['shifts', 'briefcase', 'briefcase-outline'],
      ['settings', 'settings', 'settings-outline'],
    ]) {
      const screen = find(nodes, (node) => node.type === 'TabScreen' && node.props.name === name);
      if (name === 'shifts') assert.equal(screen.props.options.title, role === 'worker' ? 'My shifts' : 'Shifts');
      for (const [focused, expected] of [[true, active], [false, inactive]]) {
        const icon = render(screen.props.options.tabBarIcon({ focused, color: '#123456' }));
        const glyph = find(icon, (node) => node.type === 'Ionicons');
        assert.equal(glyph.props.name, expected);
        assert.equal(glyph.props.color, focused ? colors.accent : colors.muted);
        const container = find(icon, (node) => node.type === 'View');
        assert.equal(!!container.props.style[1], focused);
      }
    }
    for (const name of ['day', 'all-shifts', 'add-shift', 'shift-details']) {
      assert.equal(find(nodes, (node) => node.type === 'TabScreen' && node.props.name === name).props.options.href, null);
    }
  }
});

test('accepted and destructive badges use their semantic tints in both themes', () => {
  for (const colors of Object.values(palettes)) {
    const StatusBadge = load('../src/components/StatusBadge.tsx', {
      '../theme/ThemeProvider': { useTheme: () => ({ colors }) },
    }).default;
    for (const [status, color, background] of [
      ['accepted', colors.success, colors.successSurface],
      ['cancelled', colors.destructive, colors.destructiveSurface],
      ['rejected', colors.destructive, colors.destructiveSurface],
      ['pending', colors.text, colors.badge],
    ]) {
      const nodes = render(StatusBadge({ status }));
      const badge = find(nodes, (node) => node.type === 'View');
      assert.equal(badge.props.style[1].backgroundColor, background);
      assert.equal(find(nodes, (node) => node.type === 'Text').props.style[1].color, color);
    }
  }
});

test('worker cards retain pending withdrawal and details actions', () => {
  const nodes = card({ role: 'worker', user: { uid: 'worker', email: 'worker@example.com' } });
  const withdraw = find(nodes, (node) => node.type === 'Pressable' &&
    find(node.children, (child) => child.type === 'Text' && child.props.children === 'Withdraw'));
  const details = find(nodes, (node) => node.type === 'Pressable' &&
    find(node.children, (child) => child.type === 'Text' && child.props.children === 'Details'));
  assert.ok(withdraw);
  assert.ok(details);
  assert.equal(buttonStyle(withdraw).backgroundColor, 'transparent');
  assert.equal(find(withdraw.children, (node) => node.type === 'Ionicons').props.color, palettes.light.text);
  assert.equal(find(nodes, (node) => node.type === 'Pressable' && node.props.accessibilityState?.expanded !== undefined), undefined);
});

test('empty cards show an open badge and a readable empty applicant list', () => {
  const nodes = card({ shift: { ...shift, acceptedCount: 0, capacity: 2 }, applications: [] });
  assert.ok(find(nodes, (node) => node.type === 'StatusBadge' && node.props.status === 'open'));
  assert.ok(find(nodes, (node) => node.type === 'Text' && node.props.children === 'No applicants yet.'));
  const collapsed = card({ shift: { ...shift, acceptedCount: 0, capacity: 2 }, applications: [], expanded: false });
  const applicants = find(collapsed, (node) => node.type === 'Pressable' &&
    node.props.accessibilityState?.expanded === false);
  assert.ok(find(applicants.children, (node) => node.type === 'Text' && node.props.children === 'Show applicants (0)'));
  assert.ok(find(applicants.children, (node) => node.props?.className === 'bg-brand'));
  assert.equal(buttonStyle(applicants).borderRadius, 14);
  assert.equal(find(applicants.children, (node) => node.type === 'Ionicons'), undefined);
});

test('the selected applicant decision shows a loading indicator', () => {
  const nodes = card({ busy: true, loading: true,
    decisionInProgress: { applicationId: application.id, decision: 'rejected' } });
  const reject = find(nodes, (node) => node.props?.accessibilityLabel === `Reject application from ${application.workerEmail}`);
  assert.equal(reject.props.accessibilityState.busy, true);
  assert.ok(find(reject.children, (node) => node.type === 'ActivityIndicator'));
});

function hookRunner() {
  const slots = [];
  let index = 0;
  return {
    react: {
      useState(initial) {
        const slot = index++;
        if (!(slot in slots)) slots[slot] = typeof initial === 'function' ? initial() : initial;
        return [slots[slot], (value) => { slots[slot] = typeof value === 'function' ? value(slots[slot]) : value; }];
      },
      useRef(initial) {
        const slot = index++;
        if (!(slot in slots)) slots[slot] = { current: initial };
        return slots[slot];
      },
      useCallback: (callback) => callback,
    },
    render(hook) { index = 0; return hook(); },
  };
}

test('multiple expanded cards remain independent across list renders', () => {
  const runner = hookRunner();
  const { useExpandedShifts } = load('../src/hooks/useExpandedShifts.ts', { react: runner.react });
  let state = runner.render(useExpandedShifts);
  state.toggle('first');
  state.toggle('second');
  state = runner.render(useExpandedShifts);
  assert.equal(state.expandedIds.has('first'), true);
  assert.equal(state.expandedIds.has('second'), true);
  state.toggle('first');
  state = runner.render(useExpandedShifts);
  assert.equal(state.expandedIds.has('first'), false);
  assert.equal(state.expandedIds.has('second'), true);
});

test('a synchronous guard prevents duplicate applicant decisions', async () => {
  const runner = hookRunner();
  let calls = 0;
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const services = { decideApplication: () => { calls++; return pending; } };
  const { useShiftActions } = load('../src/hooks/useShiftActions.ts', {
    react: runner.react, '../services/shifts': services,
  });
  const user = { uid: 'company', email: 'company@example.com' };
  const hook = () => useShiftActions(user);
  let state = runner.render(hook);
  const first = state.decide(application, 'accepted');
  await state.decide(application, 'rejected');
  state = runner.render(hook);
  assert.equal(calls, 1);
  assert.equal(state.busy, true);
  assert.equal(state.decisionInProgress.applicationId, application.id);
  assert.equal(state.decisionInProgress.decision, 'accepted');
  finish();
  await first;
  state = runner.render(hook);
  assert.equal(state.busy, false);
  assert.equal(state.decisionInProgress, null);
});
