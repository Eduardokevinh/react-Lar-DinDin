const { performance } = require('perf_hooks');

const generateLogs = (numLogs) => {
  const logs = [];
  const statuses = ['pending', 'approved', 'rejected'];
  const today = new Date();
  for (let i = 0; i < numLogs; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - (i % 5));
    logs.push({
      userId: `kid${(i % 3) + 1}`,
      taskId: `task${(i % 10)}`,
      timestamp: { seconds: Math.floor(date.getTime() / 1000) },
      status: statuses[i % 3]
    });
  }
  return logs;
};

const logs = generateLogs(10000);
const tasks = Array.from({ length: 10 }).map((_, i) => ({ id: `task${i}` }));
const currentUser = { id: 'kid1' };

const runOld = () => {
  const start = performance.now();
  for(let render = 0; render < 100; render++) {
      const isTaskDoneToday = (taskId, kidId) => {
        const today = new Date().toDateString();
        return logs.some(l =>
          l.userId === kidId && l.taskId === taskId && l.timestamp &&
          new Date(l.timestamp.seconds * 1000).toDateString() === today &&
          (l.status === 'pending' || l.status === 'approved')
        );
      };

      tasks.forEach(task => {
        isTaskDoneToday(task.id, currentUser.id);
      });
  }
  const end = performance.now();
  console.log(`Old approach took: ${(end - start).toFixed(2)}ms`);
};

const runNewMemoized = () => {
  const start = performance.now();

  // Simulated useMemo logic (only runs once if logs don't change)
  const todayStr = new Date().toDateString();
  const tasksDoneTodaySet = new Set(
      logs.filter(l =>
          l.timestamp &&
          (l.status === 'pending' || l.status === 'approved') &&
          new Date(l.timestamp.seconds * 1000).toDateString() === todayStr
      ).map(l => `${l.taskId}-${l.userId}`)
  );

  for(let render = 0; render < 100; render++) {
      const isTaskDoneToday = (taskId, kidId) => {
        return tasksDoneTodaySet.has(`${taskId}-${kidId}`);
      };

      tasks.forEach(task => {
        isTaskDoneToday(task.id, currentUser.id);
      });
  }
  const end = performance.now();
  console.log(`New approach (memoized) took: ${(end - start).toFixed(2)}ms`);
};

runOld();
runNewMemoized();
