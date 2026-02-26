Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionColors: ['#FFD93D', '#6BCB77', '#FF6B6B', '#4D96FF', '#9B59B6'],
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

    const total = counts.reduce((a, b) => a + b, 0);
    const hasData = total > 0;

    const analysisText = this.generateAnalysis(counts);

    this.setData({
      emotionCounts: counts,
      analysisText,
      hasData
    }, () => {
      if (hasData) {
        this.drawChart();
      }
    });
  },

  switchChartType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ chartType: type }, () => {
      if (this.data.hasData) {
        this.drawChart();
      }
    });
  },

  drawChart() {
    const { chartType } = this.data;
    if (chartType === 'bar') {
      this.drawBarChart();
    } else {
      this.drawPieChart();
    }
  },

  drawBarChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const { emotionCounts, emotionTypes, emotionLabels } = this.data;
    
    const canvasWidth = 350;
    const canvasHeight = 320;
    const margin = { top: 40, right: 20, bottom: 60, left: 40 };
    const chartWidth = canvasWidth - margin.left - margin.right;
    const chartHeight = canvasHeight - margin.top - margin.bottom;
    
    const barWidth = 36;
    const gap = (chartWidth - barWidth * emotionCounts.length) / (emotionCounts.length + 1);
    const maxCount = Math.max(...emotionCounts, 1);

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    for (let i = 0; i < emotionCounts.length; i++) {
      const x = margin.left + gap + i * (barWidth + gap);
      const barHeight = (emotionCounts[i] / maxCount) * chartHeight;
      const y = margin.top + chartHeight - barHeight;

      ctx.setFillStyle('#7EC8E3');
      ctx.fillRect(x, y, barWidth, barHeight);

      if (emotionCounts[i] > 0) {
        ctx.setFillStyle('#333333');
        ctx.setFontSize(12);
        const countText = String(emotionCounts[i]);
        const textWidth = ctx.measureText(countText).width;
        ctx.fillText(countText, x + (barWidth - textWidth) / 2, y - 8);
      }

      ctx.setFillStyle('#333333');
      ctx.setFontSize(18);
      const emojiX = x + (barWidth - 18) / 2;
      ctx.fillText(emotionTypes[i], emojiX, margin.top + chartHeight + 20);

      ctx.setFontSize(11);
      ctx.setFillStyle('#666666');
      const labelText = emotionLabels[i];
      const labelWidth = ctx.measureText(labelText).width;
      ctx.fillText(labelText, x + (barWidth - labelWidth) / 2, margin.top + chartHeight + 38);
    }

    ctx.draw();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const { emotionCounts, emotionTypes, emotionLabels, emotionColors } = this.data;
    
    const canvasWidth = 350;
    const canvasHeight = 420;
    const centerX = canvasWidth / 2;
    const centerY = 140;
    const radius = 100;
    
    const total = emotionCounts.reduce((a, b) => a + b, 0);
    
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    let currentAngle = -Math.PI / 2;
    
    for (let i = 0; i < emotionCounts.length; i++) {
      if (emotionCounts[i] === 0) continue;
      
      const sliceAngle = (emotionCounts[i] / total) * 2 * Math.PI;
      const endAngle = currentAngle + sliceAngle;
      
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, currentAngle, endAngle);
      ctx.closePath();
      ctx.setFillStyle(emotionColors[i]);
      ctx.fill();
      
      ctx.setLineWidth(2);
      ctx.setStrokeStyle('#ffffff');
      ctx.stroke();
      
      const percentage = ((emotionCounts[i] / total) * 100).toFixed(1);
      const labelAngle = currentAngle + sliceAngle / 2;
      const labelRadius = radius * 0.7;
      const labelX = centerX + Math.cos(labelAngle) * labelRadius;
      const labelY = centerY + Math.sin(labelAngle) * labelRadius;
      
      ctx.setFillStyle('#ffffff');
      ctx.setFontSize(11);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(`${percentage}%`, labelX, labelY);
      
      currentAngle = endAngle;
    }
    
    ctx.setTextAlign('left');
    ctx.setTextBaseline('alphabetic');

    const legendY = 280;
    const legendItemHeight = 28;
    const itemsPerRow = 2;
    const colWidth = canvasWidth / itemsPerRow;
    
    for (let i = 0; i < emotionTypes.length; i++) {
      const row = Math.floor(i / itemsPerRow);
      const col = i % itemsPerRow;
      const x = col * colWidth + 30;
      const y = legendY + row * legendItemHeight;
      
      ctx.setFillStyle(emotionColors[i]);
      ctx.fillRect(x, y, 14, 14);
      
      ctx.setFillStyle('#333333');
      ctx.setFontSize(13);
      ctx.fillText(`${emotionTypes[i]} ${emotionLabels[i]}`, x + 20, y + 11);
      
      const countText = `${emotionCounts[i]}次`;
      ctx.setFillStyle('#666666');
      ctx.setFontSize(12);
      ctx.fillText(countText, x + 90, y + 11);
    }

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
