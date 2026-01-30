Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionCounts: [0, 0, 0, 0, 0],
    analysisText: '',
    chartType: 'bar',
    hasNoData: false,
    pieColors: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3', '#A8E6CF']
  },

  onLoad() {
    const today = new Date();
    this.setData({
      currentYear: today.getFullYear(),
      currentMonth: today.getMonth() + 1
    }, this.loadDataAndDraw);
  },

  loadDataAndDraw() {
    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo || !userInfo._id) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'getEmotions',
      data: { userId: userInfo._id }
    }).then(res => {
      wx.hideLoading();
      if (res.result && res.result.errorCode === 0) {
        this.processEmotionData(res.result.data);
      } else {
        wx.showToast({
          title: res.result.errorMessage || '数据加载失败',
          icon: 'none'
        });
      }
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({
        title: '网络异常，请重试',
        icon: 'none'
      });
    });
  },

  processEmotionData(data) {
    const { currentYear, currentMonth, emotionTypes } = this.data;
    const counts = Array(emotionTypes.length).fill(0);

    data.forEach(item => {
      if (!item.date || !item.emotion) return;
      const dateParts = item.date.split('-');
      if (dateParts.length < 2) return;
      const year = parseInt(dateParts[0]);
      const month = parseInt(dateParts[1]);
      if (year === currentYear && month === currentMonth) {
        const index = emotionTypes.indexOf(item.emotion);
        if (index !== -1) {
          counts[index]++;
        }
      }
    });

    const analysisText = this.generateAnalysis(counts);
    const total = counts.reduce((a, b) => a + b, 0);

    this.setData({
      emotionCounts: counts,
      analysisText,
      hasNoData: total === 0
    }, this.drawCurrentChart);
  },

  drawCurrentChart() {
    const { chartType } = this.data;
    if (chartType === 'bar') {
      this.drawChart();
    } else {
      this.drawPieChart();
    }
  },

  drawChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);

    const { emotionCounts, emotionTypes, emotionLabels } = this.data;
    const canvasWidth = 300;
    const canvasHeight = 400;
    const margin = 50;
    const barWidth = 40;
    const gap = 10;
    const maxCount = Math.max(...emotionCounts, 1);
    const chartBottom = canvasHeight - 100;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    for (let i = 0; i < emotionCounts.length; i++) {
      const x = margin + i * (barWidth + gap);
      const barHeight = (emotionCounts[i] / maxCount) * (chartBottom - margin);
      const y = chartBottom - barHeight;

      ctx.setFillStyle('#7EC8E3');
      ctx.fillRect(x, y, barWidth, barHeight);

      ctx.setFillStyle('#000000');
      ctx.setFontSize(14);
      ctx.setTextAlign('center');
      ctx.fillText(emotionCounts[i], x + barWidth / 2, y - 8);

      ctx.setFontSize(22);
      ctx.fillText(emotionTypes[i], x + barWidth / 2, chartBottom + 30);

      ctx.setFontSize(12);
      ctx.setFillStyle('#666666');
      ctx.fillText(emotionLabels[i], x + barWidth / 2, chartBottom + 50);
    }

    ctx.draw();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('pieCanvas', this);
    const { emotionCounts, pieColors, emotionLabels } = this.data;
    const canvasWidth = 300;
    const canvasHeight = 350;
    const centerX = canvasWidth / 2;
    const centerY = 140;
    const radius = 100;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const total = emotionCounts.reduce((a, b) => a + b, 0);
    if (total === 0) {
      ctx.draw();
      return;
    }

    let startAngle = -Math.PI / 2;

    for (let i = 0; i < emotionCounts.length; i++) {
      const count = emotionCounts[i];
      if (count === 0) continue;

      const angle = (count / total) * 2 * Math.PI;
      const endAngle = startAngle + angle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.setFillStyle(pieColors[i]);
      ctx.fill();

      const midAngle = startAngle + angle / 2;
      const textX = centerX + Math.cos(midAngle) * (radius * 0.7);
      const textY = centerY + Math.sin(midAngle) * (radius * 0.7);

      const percentage = ((count / total) * 100).toFixed(1) + '%';
      ctx.setFillStyle('#FFFFFF');
      ctx.setFontSize(14);
      ctx.setTextAlign('center');
      ctx.fillText(percentage, textX, textY);

      startAngle = endAngle;
    }

    ctx.draw();
  },

  switchChart(e) {
    const chartType = e.currentTarget.dataset.type;
    this.setData({ chartType }, () => {
      if (!this.data.hasNoData) {
        this.drawCurrentChart();
      }
    });
  },

  generateAnalysis(counts) {
    const { emotionTypes, emotionLabels } = this.data;
    const total = counts.reduce((a, b) => a + b, 0);
    if (total === 0) return '本月尚未记录任何情绪。';

    const maxCount = Math.max(...counts);
    const maxIndexes = counts.map((c, i) => c === maxCount ? i : -1).filter(i => i !== -1);
    const dominantEmotions = maxIndexes.map(i => `${emotionTypes[i]}（${emotionLabels[i]}）`).join('、');

    // 简单分析逻辑
    const positiveIndex = emotionTypes.indexOf('😊');
    const negativeIndex = emotionTypes.indexOf('😞');

    const positive = counts[positiveIndex] || 0;
    const negative = counts[negativeIndex] || 0;

    let trend = '';
    if (positive > negative + 3) {
      trend = '整体情绪倾向积极，继续保持良好心态！';
    } else if (negative > positive + 3) {
      trend = '负面情绪较多，建议适当放松，寻求支持。';
    } else {
      trend = '情绪较为平稳，保持自我调节。';
    }

    return `你本月共记录情绪 ${total} 次。\n出现最多的是：${dominantEmotions}（共 ${maxCount} 次）。\n${trend}`;
  },

  prevMonth() {
    let { currentYear, currentMonth } = this.data;
    if (currentMonth === 1) {
      currentMonth = 12;
      currentYear--;
    } else {
      currentMonth--;
    }
    this.setData({ currentYear, currentMonth }, this.loadDataAndDraw);
  },

  nextMonth() {
    let { currentYear, currentMonth } = this.data;
    if (currentMonth === 12) {
      currentMonth = 1;
      currentYear++;
    } else {
      currentMonth++;
    }
    this.setData({ currentYear, currentMonth }, this.loadDataAndDraw);
  }
});
