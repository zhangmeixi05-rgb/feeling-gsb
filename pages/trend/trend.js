Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionColors: ['#FFD93D', '#6BCB77', '#FF6B6B', '#4D96FF', '#9B59B6'],
    emotionCounts: [0, 0, 0, 0, 0],
    emotionLegend: [],
    analysisText: '',
    chartType: 'bar',
    isEmpty: false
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

    const total = counts.reduce((a, b) => a + b, 0);
    const isEmpty = total === 0;

    const legend = counts.map((count, index) => ({
      emoji: emotionTypes[index],
      label: this.data.emotionLabels[index],
      color: this.data.emotionColors[index],
      count: count,
      percent: total > 0 ? ((count / total) * 100).toFixed(1) : 0
    })).filter(item => item.count > 0);

    const analysisText = this.generateAnalysis(counts);

    this.setData({
      emotionCounts: counts,
      emotionLegend: legend,
      analysisText,
      isEmpty
    }, this.drawChart);
  },

  drawChart() {
    const { chartType, isEmpty } = this.data;
    if (isEmpty) {
      this.clearCanvas();
      return;
    }

    if (chartType === 'bar') {
      this.drawBarChart();
    } else {
      this.drawPieChart();
    }
  },

  clearCanvas() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const query = wx.createSelectorQuery().in(this);
    query.select('.chart-canvas').boundingClientRect(rect => {
      if (rect) {
        ctx.clearRect(0, 0, rect.width, rect.height);
        ctx.draw();
      }
    }).exec();
  },

  drawBarChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const { emotionCounts, emotionTypes, emotionLabels, emotionColors } = this.data;

    const query = wx.createSelectorQuery().in(this);
    query.select('.chart-canvas').boundingClientRect(rect => {
      if (!rect) return;

      const canvasWidth = rect.width;
      const canvasHeight = rect.height;
      const padding = 60;
      const bottomPadding = 80;
      const chartWidth = canvasWidth - 2 * padding;
      const chartHeight = canvasHeight - padding - bottomPadding;

      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      const maxCount = Math.max(...emotionCounts, 1);
      const barWidth = chartWidth / emotionCounts.length * 0.6;
      const gap = chartWidth / emotionCounts.length * 0.4;

      emotionCounts.forEach((count, i) => {
        const x = padding + i * (barWidth + gap) + gap / 2;
        const barHeight = (count / maxCount) * chartHeight;
        const y = padding + chartHeight - barHeight;

        ctx.setFillStyle(emotionColors[i]);
        ctx.fillRect(x, y, barWidth, barHeight);

        if (count > 0) {
          ctx.setFillStyle('#333');
          ctx.setFontSize(12);
          ctx.setTextAlign('center');
          ctx.fillText(count.toString(), x + barWidth / 2, y - 8);
        }

        ctx.setFillStyle('#666');
        ctx.setFontSize(14);
        ctx.setTextAlign('center');
        ctx.fillText(emotionTypes[i], x + barWidth / 2, canvasHeight - bottomPadding + 25);

        ctx.setFontSize(12);
        ctx.fillText(emotionLabels[i], x + barWidth / 2, canvasHeight - bottomPadding + 45);
      });

      ctx.draw();
    }).exec();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const { emotionCounts, emotionColors } = this.data;

    const query = wx.createSelectorQuery().in(this);
    query.select('.chart-canvas').boundingClientRect(rect => {
      if (!rect) return;

      const canvasWidth = rect.width;
      const canvasHeight = rect.height;
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2 - 20;
      const radius = Math.min(canvasWidth, canvasHeight) / 2 - 60;

      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      const total = emotionCounts.reduce((a, b) => a + b, 0);
      if (total === 0) return;

      let currentAngle = -Math.PI / 2;

      emotionCounts.forEach((count, i) => {
        if (count === 0) return;

        const sliceAngle = (count / total) * 2 * Math.PI;
        const endAngle = currentAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, currentAngle, endAngle);
        ctx.closePath();
        ctx.setFillStyle(emotionColors[i]);
        ctx.fill();

        const midAngle = currentAngle + sliceAngle / 2;
        const textRadius = radius * 0.7;
        const textX = centerX + Math.cos(midAngle) * textRadius;
        const textY = centerY + Math.sin(midAngle) * textRadius;

        const percent = ((count / total) * 100).toFixed(1);
        if (percent >= 5) {
          ctx.setFillStyle('#fff');
          ctx.setFontSize(12);
          ctx.setTextAlign('center');
          ctx.fillText(percent + '%', textX, textY + 4);
        }

        currentAngle = endAngle;
      });

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 0.35, 0, 2 * Math.PI);
      ctx.setFillStyle('#fff');
      ctx.fill();

      ctx.setFillStyle('#666');
      ctx.setFontSize(14);
      ctx.setTextAlign('center');
      ctx.fillText('情绪分布', centerX, centerY + 5);

      ctx.draw();
    }).exec();
  },

  switchChartType(e) {
    const type = e.currentTarget.dataset.type;
    if (type !== this.data.chartType) {
      this.setData({ chartType: type }, this.drawChart);
    }
  },

  generateAnalysis(counts) {
    const { emotionTypes, emotionLabels } = this.data;
    const total = counts.reduce((a, b) => a + b, 0);
    if (total === 0) return '本月尚未记录任何情绪。';

    const maxCount = Math.max(...counts);
    const maxIndexes = counts.map((c, i) => c === maxCount ? i : -1).filter(i => i !== -1);
    const dominantEmotions = maxIndexes.map(i => `${emotionTypes[i]}（${emotionLabels[i]}）`).join('、');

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
