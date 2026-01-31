Page({
  data: {
    sentRequests: [],      // 发出的申请
    receivedRequests: [],  // 收到的申请
    userInfo: null,
    currentTab: 0,        // 0: 发出的申请, 1: 收到的申请
    loading: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo, loading: true }, () => {
        this.loadAllRequests();
      });
    }
  },

  // 切换标签页
  switchTab(e) {
    const tab = parseInt(e.currentTarget.dataset.tab);
    this.setData({ currentTab: tab });
  },

  // 加载所有申请记录
  loadAllRequests() {
    this.loadSentRequests();
    this.loadReceivedRequests();
  },

  // 加载发出的申请
  loadSentRequests() {
    const userId = this.data.userInfo._id;
    
    wx.cloud.database().collection('fellow')
      .where({
        userId: userId  // 查询自己发出的申请
      })
      .orderBy('timestamp', 'desc')
      .get()
      .then(res => {
        // 格式化时间并确保状态正确
        const formattedRequests = res.data.map(item => {
          // 确保isAgree是布尔值，如果没有设置则默认为null（待处理）
          let isAgree = item.isAgree;
          if (isAgree === undefined || isAgree === null) {
            isAgree = null; // 待处理状态
          }
          
          return {
            ...item,
            timestamp: this.formatTime(item.timestamp),
            isAgree: isAgree
          };
        });
        
        this.setData({
          sentRequests: formattedRequests,
          loading: false
        });
      })
      .catch(err => {
        console.error('获取发出的申请失败', err);
        wx.showToast({ title: '加载失败', icon: 'none' });
        this.setData({ loading: false });
      });
  },

  // 加载收到的申请
  loadReceivedRequests() {
    const userId = this.data.userInfo._id;
    
    wx.cloud.database().collection('fellow')
      .where({
        friendId: userId  // 查询发给自己的申请
      })
      .orderBy('timestamp', 'desc')
      .get()
      .then(res => {
        // 格式化时间并确保状态正确
        const formattedRequests = res.data.map(item => {
          // 确保isAgree是布尔值，如果没有设置则默认为null（待处理）
          let isAgree = item.isAgree;
          if (isAgree === undefined || isAgree === null) {
            isAgree = null; // 待处理状态
          }
          
          return {
            ...item,
            timestamp: this.formatTime(item.timestamp),
            isAgree: isAgree
          };
        });
        
        this.setData({
          receivedRequests: formattedRequests,
          loading: false
        });
      })
      .catch(err => {
        console.error('获取收到的申请失败', err);
        wx.showToast({ title: '加载失败', icon: 'none' });
        this.setData({ loading: false });
      });
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  },

  // 重新发送被拒绝的申请
  resendRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { friendId, nickName, avatarUrl, reason } = request;
    const self = this.data.userInfo;

    wx.showModal({
      title: '重新申请',
      content: '是否重新发送好友申请？',
      success: (res) => {
        if (res.confirm) {
          // 删除原来的申请记录
          wx.cloud.database().collection('fellow').doc(request._id).remove()
            .then(() => {
              // 创建新的申请记录
              return wx.cloud.callFunction({
                name: 'add-friend',
                data: {
                  userId: self._id,
                  friendId: friendId,
                  reason: reason || '请求添加为好友',
                  nickName: self.nickName,
                  avatarUrl: self.avatarUrl
                }
              });
            })
            .then(res => {
              if (res.result && res.result.success) {
                wx.showToast({ title: '申请已重新发送', icon: 'success' });
                this.loadSentRequests();
              } else {
                wx.showToast({ title: res.result.message || '申请失败', icon: 'none' });
              }
            })
            .catch(err => {
              console.error('重新申请失败', err);
              wx.showToast({ title: '操作失败', icon: 'none' });
            });
        }
      }
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ loading: true });
    this.loadAllRequests();
    wx.stopPullDownRefresh();
  }
});