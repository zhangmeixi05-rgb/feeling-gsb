Page({
  data: {
    newFriendRequests: [],
    userInfo: null,
    activeTab: 'pending', // pending: 待处理, history: 历史记录
    requestHistory: [],
    sentRequests: [],
    receivedRequests: []
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo }, () => {
        this.loadFriendRequests();
        this.loadRequestHistory();
      });
    }
  },

  onShow() {
    if (this.data.userInfo) {
      this.loadFriendRequests();
      this.loadRequestHistory();
    }
  },

  // 切换标签页
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'history') {
      this.loadRequestHistory();
    }
  },

  // 调用 friend-request 云函数获取待同意的请求
  loadFriendRequests() {
    const userId = this.data.userInfo._id;
    wx.cloud.callFunction({
      name: 'friend-request',
      data: { userId },
      success: res => {
        if (res.result && res.result.success) {
          this.setData({ newFriendRequests: res.result.data });
        } else {
          wx.showToast({ title: '加载请求失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('获取请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  // 加载好友申请历史记录
  loadRequestHistory() {
    const userId = this.data.userInfo._id;
    console.log('加载历史记录，userId:', userId);
    wx.cloud.callFunction({
      name: 'friend-request-history',
      data: { userId },
      success: res => {
        console.log('历史记录返回:', res.result);
        if (res.result && res.result.success) {
          this.setData({
            requestHistory: res.result.data || [],
            sentRequests: res.result.sent || [],
            receivedRequests: res.result.received || []
          });
          console.log('发出的申请:', res.result.sent);
          console.log('收到的申请:', res.result.received);
        } else {
          console.error('获取历史记录失败:', res.result);
        }
      },
      fail: err => {
        console.error('获取历史记录失败', err);
        wx.showToast({ title: '加载历史记录失败', icon: 'none' });
      }
    });
  },

  // 接受好友请求
  acceptRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName, reason } = request;
    const self = this.data.userInfo;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: true,
        userId: self._id,
        friendId: requesterId,
        userInfo: {
          nickName: self.nickName,
          avatarUrl: self.avatarUrl
        },
        friendInfo: {
          nickName,
          avatarUrl
        },
        reason: reason || '请求添加为好友'
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '添加成功', icon: 'success' });

          // 刷新我的好友页面
          const pages = getCurrentPages();
          const mySettingPage = pages.find(p => p.route === 'pages/my_setting/index');
          if (mySettingPage) {
            mySettingPage.loadFriendsFromCloud && mySettingPage.loadFriendsFromCloud();
          }

          // 延迟返回好友页面
          setTimeout(() => {
            wx.navigateBack({
              success: () => {
                console.log('成功返回好友页面');
              },
              fail: () => {
                wx.switchTab({
                  url: '/pages/my_setting/index'
                });
              }
            });
          }, 1000);
        } else {
          wx.showToast({ title: res.result.message || '添加失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('接受请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  // 拒绝好友请求
  rejectRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId } = request;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: false
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '已拒绝', icon: 'none' });
          // 立即刷新两个列表
          this.loadFriendRequests();
          this.loadRequestHistory();
          // 如果当前在待处理标签且没有待处理项了，自动切换到历史记录
          const currentPending = this.data.newFriendRequests.filter(r => r._id !== requestId);
          if (currentPending.length === 0) {
            this.setData({ activeTab: 'history' });
          }
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('拒绝请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  // 修改已拒绝的申请（重新发送）
  editRejectedRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, reason } = request;

    wx.showModal({
      title: '修改申请理由',
      content: reason || '',
      editable: true,
      placeholderText: '请输入新的申请理由',
      success: (res) => {
        if (res.confirm && res.content.trim() !== '') {
          const newReason = res.content.trim();

          wx.cloud.callFunction({
            name: 'update-request',
            data: {
              requestId: requestId,
              newReason: newReason,
              userId: this.data.userInfo._id
            },
            success: res => {
              if (res.result && res.result.success) {
                wx.showToast({ title: '申请已更新', icon: 'success' });
                this.loadRequestHistory();
              } else {
                wx.showToast({ title: res.result.message || '更新失败', icon: 'none' });
              }
            },
            fail: err => {
              console.error('更新申请失败', err);
              wx.showToast({ title: '网络异常', icon: 'none' });
            }
          });
        }
      }
    });
  },

  // 获取状态文本
  getStatusText(isAgree) {
    if (isAgree === true) return '已通过';
    if (isAgree === false) return '已拒绝';
    return '待处理';
  },

  // 获取状态样式类
  getStatusClass(isAgree) {
    if (isAgree === true) return 'status-accepted';
    if (isAgree === false) return 'status-rejected';
    return 'status-pending';
  }
});
