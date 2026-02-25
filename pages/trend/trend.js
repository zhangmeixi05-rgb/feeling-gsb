Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionColors: ['#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3', '#A8E6CF'],
    emotionCounts: [0, 0, 0, 0, 0],
    analysisText: '',
    chartType: 'bar',
    hasData: false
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
    const hasData = total > 0;

    this.setData({
      emotionCounts: counts,
      analysisText,
      hasData
    }, () => {
      if (hasData) {
        this.drawCurrentChart();
      }
    });
  },

  drawCurrentChart() {
    if (this.data.chartType === 'bar') {
      this.drawBarChart();
    } else {
      this.drawPieChart();
    }
  },

  drawBarChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);

    const { emotionCounts, emotionTypes, emotionLabels } = this.data;
    const canvasWidth = 340;
    const canvasHeight = 250;
    const margin = 40;
    const chartWidth = canvasWidth - 2 * margin;
    const chartHeight = canvasHeight - 2 * margin;
    const barWidth = chartWidth / emotionCounts.length * 0.6;
    const gap = chartWidth / emotionCounts.length * 0.4;
    const maxCount = Math.max(...emotionCounts, 1);

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.setStrokeStyle('#e0e0e0');
    ctx.setLineWidth(1);
    for (let i = 0; i <= 4; i++) {
      const y = margin + (chartHeight / 4) * i;
      ctx.beginPath();
      ctx.moveTo(margin, y);
      ctx.lineTo(canvasWidth - margin, y);
      ctx.stroke();
      const value = Math.round(maxCount - (maxCount / 4) * i);
      ctx.setFillStyle('#999');
      ctx.setFontSize(10);
      ctx.fillText(value.toString(), 5, y + 4);
    }

    for (let i = 0; i < emotionCounts.length; i++) {
      const x = margin + i * (barWidth + gap) + gap / 2;
      const barHeight = (emotionCounts[i] / maxCount) * chartHeight;
      const y = canvasHeight - margin - barHeight;

      const gradient = ctx.createLinearGradient(x, y, x, canvasHeight - margin);
      gradient.addColorStop(0, '#7EC8E3');
      gradient.addColorStop(1, '#5BA3C4');
      ctx.setFillStyle(gradient);

      ctx.fillRect(x, y, barWidth, barHeight);

      if (emotionCounts[i] > 0) {
        ctx.setFillStyle('#333');
        ctx.setFontSize(12);
        ctx.setTextAlign('center');
        ctx.fillText(emotionCounts[i].toString(), x + barWidth / 2, y - 8);
      }

      ctx.setFillStyle('#666');
      ctx.setFontSize(14);
      ctx.setTextAlign('center');
      ctx.fillText(emotionLabels[i], x + barWidth / 2, canvasHeight - 5);
      ctx.setFontSize(18);
      ctx.fillText(emotionTypes[i], x + barWidth / 2, canvasHeight - 25);
    }

    ctx.draw();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('pieCanvas', this);

    const { emotionCounts, emotionColors, emotionTypes } = this.data;
    const canvasWidth = 340;
    const canvasHeight = 250;
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const radius = Math.min(canvasWidth, canvasHeight) / 2 - 40;
    const innerRadius = radius * 0.5;

    const total = emotionCounts.reduce((a, b) => a + b, 0);
    if (total === 0) {
      ctx.draw();
      return;
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    let startAngle = -Math.PI / 2;

    for (let i = 0; i < emotionCounts.length; i++) {
      const count = emotionCounts[i];
      if (count === 0) continue;

      const sliceAngle = (count / total) * 2 * Math.PI;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.setFillStyle(emotionColors[i]);
      ctx.fill();

      const midAngle = startAngle + sliceAngle / 2;
      const labelRadius = radius * 0.7;
      const labelX = centerX + Math.cos(midAngle) * labelRadius;
      const labelY = centerY + Math.sin(midAngle) * labelRadius;

      const percentage = ((count / total) * 100).toFixed(1) + '%';

      ctx.setFillStyle('#fff');
      ctx.setFontSize(12);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(percentage, labelX, labelY);

      ctx.setFontSize(16);
      ctx.fillText(emotionTypes[i], labelX, labelY + 16);

      startAngle = endAngle;
    }

    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius, 0, 2 * Math.PI);
    ctx.setFillStyle('#ffffff');
    ctx.fill();

    ctx.setFillStyle('#333');
    ctx.setFontSize(14);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText('总计', centerX, centerY - 10);
    ctx.setFontSize(20);
    ctx.fillText(total.toString(), centerX, centerY + 15);

    ctx.draw();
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

  switchToBar() {
    if (this.data.chartType === 'bar') return;
    this.setData({ chartType: 'bar' }, () => {
      if (this.data.hasData) {
        this.drawBarChart();
      }
    });
  },

  switchToPie() {
    if (this.data.chartType === 'pie') return;
    this.setData({ chartType: 'pie' }, () => {
      if (this.data.hasData) {
        this.drawPieChart();
      }
    });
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
