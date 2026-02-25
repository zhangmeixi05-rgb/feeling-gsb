Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionColors: ['#7EC8E3', '#FFB6C1', '#FF6B6B', '#9B59B6', '#2ECC71'],
    emotionCounts: [0, 0, 0, 0, 0],
    analysisText: '',
    chartType: 'bar',
    hasData: true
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
    const hasData = total > 0;
    const analysisText = this.generateAnalysis(counts);

    this.setData({
      emotionCounts: counts,
      analysisText,
      hasData
    }, this.drawChart);
  },

  switchChart() {
    const newType = this.data.chartType === 'bar' ? 'pie' : 'bar';
    this.setData({
      chartType: newType
    }, this.drawChart);
  },

  drawChart() {
    if (this.data.chartType === 'bar') {
      this.drawBarChart();
    } else {
      this.drawPieChart();
    }
  },

  drawBarChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);

    const { emotionCounts, emotionTypes, emotionLabels } = this.data;
    const canvasWidth = 350;
    const canvasHeight = 250;
    const margin = 30;
    const bottomMargin = 50;
    const totalBarSpace = canvasWidth - 2 * margin;
    const barWidth = totalBarSpace / emotionCounts.length * 0.7;
    const gap = totalBarSpace / emotionCounts.length * 0.3;
    const maxCount = Math.max(...emotionCounts, 1);

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.setStrokeStyle('#e0e0e0');
    ctx.setLineWidth(1);
    for (let i = 0; i <= 5; i++) {
      const y = canvasHeight - bottomMargin - (i * (canvasHeight - margin - bottomMargin) / 5);
      ctx.beginPath();
      ctx.moveTo(margin - 10, y);
      ctx.lineTo(canvasWidth - margin + 10, y);
      ctx.stroke();
    }

    for (let i = 0; i < emotionCounts.length; i++) {
      const x = margin + i * (barWidth + gap) + gap / 2;
      const barHeight = (emotionCounts[i] / maxCount) * (canvasHeight - margin - bottomMargin);
      const y = canvasHeight - bottomMargin - barHeight;

      ctx.setFillStyle(this.data.emotionColors[i]);
      ctx.fillRect(x, y, barWidth, barHeight);

      ctx.setFillStyle('#333333');
      ctx.setFontSize(12);
      ctx.setTextAlign('center');
      ctx.fillText(emotionCounts[i], x + barWidth / 2, y - 5);

      ctx.setFontSize(18);
      ctx.fillText(emotionTypes[i], x + barWidth / 2, canvasHeight - bottomMargin + 18);

      ctx.setFontSize(10);
      ctx.setFillStyle('#666666');
      ctx.fillText(emotionLabels[i], x + barWidth / 2, canvasHeight - bottomMargin + 32);
    }

    ctx.draw();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);

    const { emotionCounts, emotionTypes, emotionLabels, emotionColors } = this.data;
    const canvasWidth = 350;
    const canvasHeight = 250;
    const centerX = canvasWidth / 2;
    const centerY = 110;
    const radius = 80;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const total = emotionCounts.reduce((a, b) => a + b, 0);
    
    if (total === 0) {
      ctx.setFillStyle('#999999');
      ctx.setFontSize(16);
      ctx.setTextAlign('center');
      ctx.fillText('暂无数据', centerX, centerY);
      ctx.draw();
      return;
    }

    let startAngle = -Math.PI / 2;

    emotionCounts.forEach((count, index) => {
      if (count === 0) return;

      const sliceAngle = (count / total) * 2 * Math.PI;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.setFillStyle(emotionColors[index]);
      ctx.fill();

      const midAngle = startAngle + sliceAngle / 2;
      const labelRadius = radius * 0.65;
      const labelX = centerX + Math.cos(midAngle) * labelRadius;
      const labelY = centerY + Math.sin(midAngle) * labelRadius;

      const percentage = ((count / total) * 100).toFixed(1);
      ctx.setFillStyle('#ffffff');
      ctx.setFontSize(12);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(percentage + '%', labelX, labelY);

      startAngle = endAngle;
    });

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
