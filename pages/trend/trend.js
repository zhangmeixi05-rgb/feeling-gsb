Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    emotionTypes: ['😊', '😞', '😠', '😱', '😌'],
    emotionLabels: ['开心', '难过', '生气', '害怕', '平静'],
    emotionCounts: [0, 0, 0, 0, 0],
    analysisText: '',
    chartType: 'bar', // 'bar' 或 'pie'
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

    // 数据库中记录的日期字段格式假设为 yyyy-mm-dd 或类似，需要根据实际调整
    data.forEach(item => {
      if (!item.date || !item.emotion) return;
      // 解析日期年月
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

  drawChart() {
    const { chartType } = this.data;
    
    if (chartType === 'bar') {
      this.drawBarChart();
    } else if (chartType === 'pie') {
      this.drawPieChart();
    }
  },

  drawBarChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);

    const { emotionCounts, emotionTypes, emotionLabels, hasData } = this.data;
    const canvasWidth = 300;
    const canvasHeight = 450; // 增加高度以容纳标签
    const margin = 40;
    const barWidth = 30;
    const gap = 20;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 如果没有数据，显示空状态
    if (!hasData) {
      ctx.setFillStyle('#999999');
      ctx.setFontSize(16);
      ctx.fillText('本月无情绪记录', canvasWidth/2 - 60, canvasHeight/2);
      ctx.draw();
      return;
    }

    const maxCount = Math.max(...emotionCounts, 1);
    // 调整图表区域高度，为底部标签留出更多空间
    const chartHeight = canvasHeight - 100; // 为底部标签留出100px空间

    for (let i = 0; i < emotionCounts.length; i++) {
      const x = margin + i * (barWidth + gap);
      const barHeight = (emotionCounts[i] / maxCount) * (chartHeight - margin);
      const y = chartHeight - margin - barHeight;

      ctx.setFillStyle('#7EC8E3');
      ctx.fillRect(x, y, barWidth, barHeight);

      ctx.setFillStyle('#000000');
      ctx.setFontSize(14);
      ctx.fillText(emotionCounts[i], x + 5, y - 5);

      // 显示 emoji 表情，居中对齐
      ctx.setFontSize(20);
      ctx.setTextAlign('center');
      ctx.fillText(emotionTypes[i], x + barWidth/2, chartHeight - 50);
      
      // 显示情绪标签，居中对齐
      ctx.setFontSize(12);
      ctx.fillText(emotionLabels[i], x + barWidth/2, chartHeight - 25);
      
      // 重置文本对齐方式
      ctx.setTextAlign('left');
    }

    ctx.draw();
  },

  drawPieChart() {
    const ctx = wx.createCanvasContext('trendCanvas', this);
    const { emotionCounts, emotionTypes, emotionLabels, hasData } = this.data;
    
    const canvasWidth = 300;
    const canvasHeight = 450; // 进一步增加高度以容纳图例
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2 - 50; // 进一步上移饼图为图例留出更多空间
    const radius = 80; // 进一步减小半径
    
    // 计算总数
    const total = emotionCounts.reduce((a, b) => a + b, 0);
    
    // 如果没有数据，显示空状态
    if (!hasData || total === 0) {
      ctx.setFillStyle('#999999');
      ctx.setFontSize(16);
      ctx.fillText('本月无情绪记录', centerX - 60, centerY);
      ctx.draw();
      return;
    }
    
    // 定义颜色
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];
    
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    
    // 绘制饼图
    let currentAngle = -Math.PI / 2; // 从顶部开始
    
    for (let i = 0; i < emotionCounts.length; i++) {
      if (emotionCounts[i] === 0) continue;
      
      const percentage = emotionCounts[i] / total;
      const angle = percentage * 2 * Math.PI;
      
      // 绘制扇形
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + angle);
      ctx.closePath();
      ctx.setFillStyle(colors[i]);
      ctx.fill();
      
      // 绘制百分比文本
      const textAngle = currentAngle + angle / 2;
      const textX = centerX + Math.cos(textAngle) * (radius * 0.7);
      const textY = centerY + Math.sin(textAngle) * (radius * 0.7);
      
      ctx.setFillStyle('#FFFFFF');
      ctx.setFontSize(14);
      ctx.fillText(`${(percentage * 100).toFixed(1)}%`, textX - 15, textY);
      
      currentAngle += angle;
    }
    
    // 绘制图例
    let legendY = canvasHeight - 100; // 为图例留出更多空间
    let legendX = 20;
    let legendItems = [];
    
    // 先收集有数据的情绪类型
    for (let i = 0; i < emotionTypes.length; i++) {
      if (emotionCounts[i] > 0) {
        legendItems.push({
          type: emotionTypes[i],
          label: emotionLabels[i],
          color: colors[i],
          count: emotionCounts[i],
          percentage: ((emotionCounts[i] / total) * 100).toFixed(1)
        });
      }
    }
    
    // 绘制图例项
    legendItems.forEach((item, index) => {
      // 调整图例位置，每行最多2个以确保清晰显示
      if (index > 0 && index % 2 === 0) {
        legendY += 30;
        legendX = 20;
      }
      
      // 绘制颜色块
      ctx.setFillStyle(item.color);
      ctx.fillRect(legendX, legendY, 15, 15);
      
      // 绘制emoji和标签
      ctx.setFillStyle('#000000');
      ctx.setFontSize(12);
      ctx.fillText(`${item.type} ${item.label}(${item.percentage}%)`, legendX + 20, legendY + 12);
      
      legendX += 140; // 增加间距以容纳更长的文本
    });
    
    ctx.draw();
  },

  switchChartType() {
    const { chartType } = this.data;
    const newChartType = chartType === 'bar' ? 'pie' : 'bar';
    this.setData({
      chartType: newChartType
    }, this.drawChart);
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
